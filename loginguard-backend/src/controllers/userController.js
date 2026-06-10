const bcrypt = require('bcrypt');
const { Op } = require('sequelize');
const User = require('../models/User');
const LoginLog = require('../models/LoginLog');
const { getLoginContext } = require('../utils/loginContext');
const { validatePasswordStrength } = require('../utils/passwordValidator');

// UC03 – GET /api/user/login-history
async function getLoginHistory(req, res) {
  const { page = 1, limit = 15, status, from, to } = req.query;

  // BR1: chỉ lấy log của chính tài khoản
  const where = { user_id: req.user.userId };

  if (status) where.status = status;

  if (from || to) {
    where.created_at = {};
    if (from) where.created_at[Op.gte] = new Date(from + 'T00:00:00');
    if (to)   where.created_at[Op.lte] = new Date(to   + 'T23:59:59');
  }

  try {
    const pageNum  = Math.max(1, parseInt(page));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

    const { rows, count } = await LoginLog.findAndCountAll({
      where,
      order: [['created_at', 'DESC']], // BR3
      limit: limitNum,
      offset: (pageNum - 1) * limitNum,
      // BR2: không trả về trường nhạy cảm
      attributes: ['id', 'ip_address', 'user_agent', 'status', 'risk_score', 'created_at'],
    });

    return res.json({
      logs: rows,
      pagination: { total: count, page: pageNum, limit: limitNum, totalPages: Math.ceil(count / limitNum) },
    });
  } catch (err) {
    console.error('Lỗi lấy lịch sử:', err);
    return res.status(500).json({ message: 'Lỗi hệ thống. Vui lòng thử lại.' });
  }
}

// UC04 – PUT /api/user/change-password
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const context = getLoginContext(req);

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: 'Vui lòng nhập đầy đủ thông tin.' });
  }

  // BR1: Kiểm tra độ mạnh mật khẩu mới
  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) return res.status(400).json({ message: strengthError });

  try {
    const user = await User.findByPk(req.user.userId);
    if (!user) return res.status(404).json({ message: 'Người dùng không tồn tại.' });

    // E1: Xác minh mật khẩu hiện tại
    const isCurrentValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isCurrentValid) {
      return res.status(401).json({ message: 'Mật khẩu hiện tại không đúng.' });
    }

    // E2: Mật khẩu mới không được trùng mật khẩu cũ
    const isSameAsOld = await bcrypt.compare(newPassword, user.password_hash);
    if (isSameAsOld) {
      return res.status(400).json({ message: 'Mật khẩu mới không được trùng với mật khẩu hiện tại.' });
    }

    // BR2: Lưu dạng hash có muối
    const newHash = await bcrypt.hash(newPassword, 10);
    const now = new Date();

    // BR3: password_changed_at làm vô hiệu tất cả token cũ
    await user.update({ password_hash: newHash, password_changed_at: now });

    // UC10: Ghi log sự kiện đổi mật khẩu
    await LoginLog.create({
      user_id: user.id,
      username_attempted: user.username,
      ip_address: context.ip,
      user_agent: context.userAgent,
      status: 'password_changed',
      risk_score: 0,
    });

    return res.json({ message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.' });

  } catch (err) {
    console.error('Lỗi đổi mật khẩu:', err);
    // E3
    return res.status(500).json({ message: 'Lỗi hệ thống. Mật khẩu giữ nguyên.' });
  }
}

module.exports = { getLoginHistory, changePassword };
