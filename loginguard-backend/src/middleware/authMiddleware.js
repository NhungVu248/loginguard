const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Chưa đăng nhập. Vui lòng đăng nhập lại.' });
  }

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.' });
  }

  const user = await User.findByPk(decoded.userId, {
    attributes: ['id', 'username', 'email', 'role', 'is_locked', 'lock_type', 'password_changed_at', 'force_logout_at'],
  });
  if (!user) return res.status(401).json({ message: 'Tài khoản không tồn tại.' });

  // Kiểm tra tài khoản bị khóa (UC07 BR3 – có hiệu lực ngay sau khi admin khóa)
  if (user.is_locked && user.lock_type === 'permanent') {
    return res.status(403).json({ message: 'Tài khoản đã bị khóa vĩnh viễn.', code: 'ACCOUNT_LOCKED' });
  }
  if (user.is_locked && user.lock_type === 'temporary') {
    const now = new Date();
    if (!user.locked_until || user.locked_until > now) {
      return res.status(403).json({ message: 'Tài khoản đang bị khóa tạm thời.', code: 'ACCOUNT_LOCKED' });
    }
  }

  // Kiểm tra buộc đăng xuất (đổi mật khẩu UC04 hoặc admin khóa UC07)
  const t = decoded.iat;
  const changedAt  = user.password_changed_at ? Math.floor(user.password_changed_at.getTime() / 1000) : 0;
  const forceLogAt = user.force_logout_at      ? Math.floor(user.force_logout_at.getTime()      / 1000) : 0;
  if (t < Math.max(changedAt, forceLogAt)) {
    return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', code: 'SESSION_EXPIRED' });
  }

  req.user = { userId: decoded.userId, username: decoded.username, role: decoded.role };
  next();
}

module.exports = authMiddleware;
