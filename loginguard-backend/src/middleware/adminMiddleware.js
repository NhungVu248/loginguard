// UC05/06/07 BR1 – chỉ admin mới được truy cập
function adminMiddleware(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Bạn không có quyền truy cập tính năng này.' });
  }
  next();
}

module.exports = adminMiddleware;
