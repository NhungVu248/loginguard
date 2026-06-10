const bcrypt  = require('bcrypt');
const jwt     = require('jsonwebtoken');
const { Op }  = require('sequelize');
const User      = require('../models/User');
const LoginLog  = require('../models/LoginLog');
const { getLoginContext }   = require('../utils/loginContext');
const { calculateRiskScore } = require('../utils/riskScorer');
const { createAlert }        = require('../utils/alertService');
const { isBlocked }          = require('../utils/ipBlockService');
const { detectDevice }       = require('../utils/deviceDetector');
const configService          = require('../utils/configService');

// UC10 BR1/BR2/BR3 – Append-only, không lưu mật khẩu/OTP, không làm gián đoạn luồng chính
async function writeLog(fields) {
  try {
    await LoginLog.create(fields);
  } catch (err) {
    // UC10 E1 – đưa vào hàng đợi retry (đơn giản: ghi stderr)
    console.error('[UC10] Ghi log thất bại:', err.message);
  }
}

function makeToken(user) {
  return jwt.sign(
    { userId: user.id, username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
}

// UC12 BR2 – Phát hiện brute-force theo IP (một IP thử nhiều tài khoản khác nhau)
async function checkIPBruteForce(ip, maxAttempts, username) {
  try {
    const windowMin = await configService.get('IP_BRUTE_FORCE_WINDOW_MIN');
    const mult      = await configService.get('IP_BRUTE_FORCE_MULTIPLIER');
    const threshold = maxAttempts * mult;
    const since     = new Date(Date.now() - windowMin * 60000);

    const count = await LoginLog.count({
      where: { ip_address: ip, status: 'failed', created_at: { [Op.gte]: since } },
    });

    if (count >= threshold) {
      // UC14 – Tạo cảnh báo ip_brute_force (dedup tự xử lý trùng lặp)
      await createAlert({
        username,
        alert_type: 'ip_brute_force',
        severity: 'high',
        ip_address: ip,
      });
    }
  } catch { /* silent – không ảnh hưởng luồng chính */ }
}

async function login(req, res) {
  const { username, password } = req.body;
  const context = getLoginContext(req);

  try {
    // ── Bước 1: UC08 – Kiểm tra IP bị chặn (BR3 whitelist ưu tiên) ──
    if (await isBlocked(context.ip)) {
      await writeLog({
        username_attempted: username,
        ip_address: context.ip,
        user_agent: context.userAgent,
        status: 'blocked_ip',
        risk_score: 100,
      });
      await createAlert({
        username,
        alert_type: 'ip_blocked',
        severity: 'high',
        ip_address: context.ip,
        user_agent: context.userAgent,
      });
      return res.status(403).json({ message: 'Kết nối của bạn bị từ chối.' });
    }

    // ── Bước 2: UC09 – Nạp cấu hình từ DB ──
    const [MAX_LOGIN_ATTEMPTS, LOCK_DURATION_MINUTES, mediumThreshold, highThreshold] =
      await Promise.all([
        configService.get('MAX_LOGIN_ATTEMPTS'),
        configService.get('LOCK_DURATION_MINUTES'),
        configService.get('RISK_SCORE_MEDIUM_THRESHOLD'),
        configService.get('RISK_SCORE_HIGH_THRESHOLD'),
      ]);

    // ── Bước 3: Tìm người dùng ──
    const user = await User.findOne({ where: { username } });

    if (!user) {
      // UC10 E2 – Thiếu user_id; ghi với giá trị mặc định
      await writeLog({ username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'failed', risk_score: 0 });
      return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
    }

    // ── Bước 4: Kiểm tra khoá ──
    if (user.is_locked && user.lock_type === 'permanent') {
      await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'account_locked', risk_score: 0 });
      return res.status(403).json({ message: 'Tài khoản đã bị khóa vĩnh viễn. Vui lòng liên hệ quản trị viên.' });
    }

    if (user.is_locked && user.lock_type === 'temporary') {
      const now = new Date();
      if (user.locked_until && user.locked_until > now) {
        const remaining = Math.ceil((user.locked_until - now) / 60000);
        await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'account_locked', risk_score: 0 });
        return res.status(403).json({ message: `Tài khoản đang bị khóa tạm thời. Vui lòng thử lại sau ${remaining} phút.` });
      }
      // Hết hạn → tự mở khoá
      await user.update({ is_locked: false, lock_type: null, locked_until: null, failed_attempts: 0 });
    }

    // ── Bước 5: Xác thực mật khẩu ──
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      const newFailed = user.failed_attempts + 1;

      // UC12 BR1 – Brute-force per-account: vượt ngưỡng → khóa tạm thời
      if (newFailed >= MAX_LOGIN_ATTEMPTS) {
        const lockedUntil = new Date(Date.now() + LOCK_DURATION_MINUTES * 60000);
        await user.update({ failed_attempts: newFailed, is_locked: true, lock_type: 'temporary', locked_until: lockedUntil });
        await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'account_locked', risk_score: 100 });
        // UC14 BR3 – Cảnh báo brute_force
        await createAlert({ user_id: user.id, username, alert_type: 'brute_force', severity: 'high', ip_address: context.ip, user_agent: context.userAgent });
        return res.status(403).json({ message: `Tài khoản bị khóa ${LOCK_DURATION_MINUTES} phút do đăng nhập sai quá ${MAX_LOGIN_ATTEMPTS} lần.` });
      }

      await user.update({ failed_attempts: newFailed });
      await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'failed', risk_score: 0 });

      // UC12 BR2 – Brute-force per-IP (song song, không chặn response)
      checkIPBruteForce(context.ip, MAX_LOGIN_ATTEMPTS, username);

      const remaining = MAX_LOGIN_ATTEMPTS - newFailed;
      return res.status(401).json({
        message: `Tên đăng nhập hoặc mật khẩu không đúng. Còn ${remaining} lần thử.`,
      });
    }

    // ── Bước 6: Mật khẩu đúng ──

    // UC13 – Phát hiện thiết bị/IP mới
    const { isNewIP, isNewDevice } = await detectDevice(user.id, context.ip, context.userAgent);

    // UC11 – Tính điểm rủi ro với đầy đủ yếu tố (UC09 cấu hình ngưỡng)
    const loginHour = context.loginTime.getHours();
    const { score: riskScore, level: riskLevel } = calculateRiskScore({
      failedAttemptsRecent: user.failed_attempts,
      loginHour,
      isNewIP,
      isNewDevice,
      mediumThreshold,
      highThreshold,
    });

    // UC13 – Cảnh báo thiết bị/IP mới (mức medium, không chặn đăng nhập)
    if (isNewDevice || isNewIP) {
      createAlert({
        user_id: user.id,
        username,
        alert_type: 'new_device_login',
        severity: 'medium',
        ip_address: context.ip,
        user_agent: context.userAgent,
      });
    }

    // UC02 – Rủi ro trung bình / cao → yêu cầu OTP
    if (riskLevel === 'medium' || riskLevel === 'high') {
      await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'otp_required', risk_score: riskScore });
      // UC14 – Cảnh báo high_risk_login
      createAlert({ user_id: user.id, username, alert_type: 'high_risk_login', severity: riskLevel, ip_address: context.ip, user_agent: context.userAgent });
      return res.status(200).json({
        status: 'OTP_REQUIRED',
        message: 'Phát hiện dấu hiệu bất thường. Vui lòng xác minh OTP.',
        riskLevel,
      });
    }

    // Đăng nhập thành công – reset bộ đếm sai
    await user.update({ failed_attempts: 0, is_locked: false, lock_type: null, locked_until: null });
    const token = makeToken(user);
    await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'success', risk_score: riskScore });

    return res.status(200).json({
      status: 'SUCCESS',
      message: 'Đăng nhập thành công.',
      token,
      user: { id: user.id, username: user.username, email: user.email, role: user.role },
    });

  } catch (err) {
    console.error('Lỗi đăng nhập:', err);
    // UC11 E2 – Lỗi tính toán → log với risk_score mặc định an toàn
    await writeLog({ username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'failed', risk_score: 0 });
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
  }
}

module.exports = { login };
