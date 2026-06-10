const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const User = require('../models/User');
const OTP = require('../models/OTP');
const LoginLog = require('../models/LoginLog');
const { sendOTPEmail } = require('../utils/emailService');
const { getLoginContext } = require('../utils/loginContext');

const OTP_EXPIRES_SECONDS = parseInt(process.env.OTP_EXPIRES_SECONDS) || 300;
const OTP_MAX_ATTEMPTS = parseInt(process.env.OTP_MAX_ATTEMPTS) || 3;
const OTP_MAX_RESEND = parseInt(process.env.OTP_MAX_RESEND) || 3;

function generateOTPCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// POST /api/auth/otp/send  (cũng dùng cho gửi lại – BR2, BR3)
async function sendOTP(req, res) {
  const { username } = req.body;
  if (!username) return res.status(400).json({ message: 'Thiếu tên đăng nhập.' });

  try {
    const user = await User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ message: 'Người dùng không tồn tại.' });

    // BR3: Giới hạn số lần gửi OTP trong 1 giờ
    const recentCount = await OTP.count({
      where: {
        user_id: user.id,
        created_at: { [Op.gte]: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });

    if (recentCount >= OTP_MAX_RESEND + 1) {
      return res.status(429).json({
        message: `Đã gửi OTP quá ${OTP_MAX_RESEND + 1} lần. Vui lòng thử lại sau 1 giờ.`,
        code: 'OTP_RESEND_LIMIT',
      });
    }

    // BR2: Vô hiệu hóa tất cả OTP cũ chưa dùng
    await OTP.update({ is_used: true }, { where: { user_id: user.id, is_used: false } });

    // Sinh OTP mới
    const otpCode = generateOTPCode();
    const otpHash = await bcrypt.hash(otpCode, 8);
    const expiresAt = new Date(Date.now() + OTP_EXPIRES_SECONDS * 1000);

    await OTP.create({ user_id: user.id, otp_hash: otpHash, expires_at: expiresAt });

    const expiresMinutes = Math.ceil(OTP_EXPIRES_SECONDS / 60);
    await sendOTPEmail(user.email, otpCode, expiresMinutes);

    return res.status(200).json({
      message: `Mã OTP đã được gửi. Hiệu lực ${expiresMinutes} phút.`,
      expiresIn: OTP_EXPIRES_SECONDS,
      remainingResend: OTP_MAX_RESEND - recentCount,
    });

  } catch (err) {
    console.error('Lỗi gửi OTP:', err);
    return res.status(500).json({ message: 'Không thể gửi OTP. Vui lòng thử lại sau.' });
  }
}

// POST /api/auth/otp/verify
async function verifyOTP(req, res) {
  const { username, otp } = req.body;
  const context = getLoginContext(req);

  if (!username || !otp) {
    return res.status(400).json({ message: 'Thiếu thông tin xác minh.' });
  }

  try {
    const user = await User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ message: 'Người dùng không tồn tại.' });

    // Tìm OTP hợp lệ gần nhất
    const otpRecord = await OTP.findOne({
      where: {
        user_id: user.id,
        is_used: false,
        expires_at: { [Op.gt]: new Date() },
      },
      order: [['created_at', 'DESC']],
    });

    // E1: OTP hết hạn hoặc không tồn tại
    if (!otpRecord) {
      return res.status(400).json({
        message: 'Mã OTP đã hết hạn hoặc không tồn tại. Vui lòng yêu cầu mã mới.',
        code: 'OTP_EXPIRED',
      });
    }

    // E2: Vượt quá số lần thử
    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      await otpRecord.update({ is_used: true });
      await LoginLog.create({
        user_id: user.id,
        username_attempted: username,
        ip_address: context.ip,
        user_agent: context.userAgent,
        status: 'failed',
        risk_score: 80,
      });
      return res.status(403).json({
        message: 'Nhập sai OTP quá nhiều lần. Tiến trình đăng nhập bị hủy.',
        code: 'OTP_MAX_ATTEMPTS',
      });
    }

    // 4a: Sai OTP
    const isValid = await bcrypt.compare(String(otp).trim(), otpRecord.otp_hash);
    if (!isValid) {
      const newAttempts = otpRecord.attempts + 1;
      await otpRecord.update({ attempts: newAttempts });
      const remaining = OTP_MAX_ATTEMPTS - newAttempts;

      if (remaining === 0) {
        await otpRecord.update({ is_used: true });
        await LoginLog.create({
          user_id: user.id,
          username_attempted: username,
          ip_address: context.ip,
          user_agent: context.userAgent,
          status: 'failed',
          risk_score: 80,
        });
        return res.status(403).json({
          message: 'Nhập sai OTP quá nhiều lần. Tiến trình đăng nhập bị hủy.',
          code: 'OTP_MAX_ATTEMPTS',
        });
      }

      return res.status(400).json({
        message: `Mã OTP không đúng. Còn ${remaining} lần thử.`,
        code: 'OTP_INVALID',
        remainingAttempts: remaining,
      });
    }

    // OTP hợp lệ — cấp JWT (bước 5, 6)
    await otpRecord.update({ is_used: true });
    await user.update({ failed_attempts: 0, is_locked: false, lock_type: null, locked_until: null });

    const token = jwt.sign(
      { userId: user.id, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
    );

    // UC10: Ghi log thành công
    await LoginLog.create({
      user_id: user.id,
      username_attempted: username,
      ip_address: context.ip,
      user_agent: context.userAgent,
      status: 'success',
      risk_score: 0,
    });

    return res.status(200).json({
      status: 'SUCCESS',
      message: 'Xác minh thành công. Đăng nhập hoàn tất.',
      token,
      user: { id: user.id, username: user.username, email: user.email, role: user.role },
    });

  } catch (err) {
    console.error('Lỗi xác minh OTP:', err);
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại sau.' });
  }
}

module.exports = { sendOTP, verifyOTP };
