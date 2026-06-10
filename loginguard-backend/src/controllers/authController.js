const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const LoginLog = require('../models/LoginLog');
const { getLoginContext } = require('../utils/loginContext');
const { calculateRiskScore } = require('../utils/riskScorer');
const { createAlert } = require('../utils/alertService');

const MAX_LOGIN_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
const LOCK_DURATION_MINUTES = parseInt(process.env.LOCK_DURATION_MINUTES) || 30;

function getBlockedIPs() {
  return (process.env.BLOCKED_IPS || '').split(',').map(ip => ip.trim()).filter(Boolean);
}

async function writeLog(fields) {
  try { await LoginLog.create(fields); } catch (err) { console.error('Ghi log thất bại:', err.message); }
}

function makeToken(user) {
  return jwt.sign(
    { userId: user.id, username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
}

async function login(req, res) {
  const { username, password } = req.body;
  const context = getLoginContext(req);

  try {
    // E3 – UC08
    if (getBlockedIPs().includes(context.ip)) {
      await writeLog({ username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'blocked_ip', risk_score: 100 });
      await createAlert({ username, alert_type: 'ip_blocked', severity: 'high', ip_address: context.ip, user_agent: context.userAgent });
      return res.status(403).json({ message: 'Kết nối của bạn bị từ chối.' });
    }

    const user = await User.findOne({ where: { username } });

    // E1 – BR3
    if (!user) {
      await writeLog({ username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'failed', risk_score: 0 });
      return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
    }

    // E2 – khóa vĩnh viễn
    if (user.is_locked && user.lock_type === 'permanent') {
      await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'account_locked', risk_score: 0 });
      return res.status(403).json({ message: 'Tài khoản đã bị khóa vĩnh viễn. Vui lòng liên hệ quản trị viên.' });
    }

    // E2 – khóa tạm thời
    if (user.is_locked && user.lock_type === 'temporary') {
      const now = new Date();
      if (user.locked_until && user.locked_until > now) {
        const remaining = Math.ceil((user.locked_until - now) / 60000);
        await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'account_locked', risk_score: 0 });
        return res.status(403).json({ message: `Tài khoản đang bị khóa tạm thời. Vui lòng thử lại sau ${remaining} phút.` });
      }
      await user.update({ is_locked: false, lock_type: null, locked_until: null, failed_attempts: 0 });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      const newFailed = user.failed_attempts + 1;

      // UC12 – BR1
      if (newFailed >= MAX_LOGIN_ATTEMPTS) {
        const lockedUntil = new Date(Date.now() + LOCK_DURATION_MINUTES * 60000);
        await user.update({ failed_attempts: newFailed, is_locked: true, lock_type: 'temporary', locked_until: lockedUntil });
        await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'account_locked', risk_score: 100 });
        // UC14 – sinh cảnh báo brute-force
        await createAlert({ user_id: user.id, username, alert_type: 'brute_force', severity: 'high', ip_address: context.ip, user_agent: context.userAgent });
        return res.status(403).json({ message: `Tài khoản bị khóa tạm thời ${LOCK_DURATION_MINUTES} phút do đăng nhập sai quá ${MAX_LOGIN_ATTEMPTS} lần.` });
      }

      await user.update({ failed_attempts: newFailed });
      await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'failed', risk_score: 0 });
      return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
    }

    // Mật khẩu đúng – tính điểm rủi ro
    const loginHour = context.loginTime.getHours();
    const { score: riskScore, level: riskLevel } = calculateRiskScore({
      failedAttemptsRecent: user.failed_attempts,
      loginHour,
      isNewDevice: false,
    });

    // BR2 – UC02
    if (riskLevel === 'medium' || riskLevel === 'high') {
      await writeLog({ user_id: user.id, username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'otp_required', risk_score: riskScore });
      // UC14 – sinh cảnh báo rủi ro cao
      await createAlert({ user_id: user.id, username, alert_type: 'high_risk_login', severity: riskLevel, ip_address: context.ip, user_agent: context.userAgent });
      return res.status(200).json({ status: 'OTP_REQUIRED', message: 'Phát hiện dấu hiệu bất thường. Vui lòng xác minh OTP.', riskLevel });
    }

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
    await writeLog({ username_attempted: username, ip_address: context.ip, user_agent: context.userAgent, status: 'failed', risk_score: 0 });
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
  }
}

module.exports = { login };
