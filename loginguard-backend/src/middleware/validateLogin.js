// Kiểm tra định dạng dữ liệu đầu vào (bước 3 – luồng thông thường UC01)
function validateLogin(req, res, next) {
  const { username, password } = req.body;

  if (!username || typeof username !== 'string' || username.trim() === '') {
    return res.status(400).json({ message: 'Tên đăng nhập không được để trống.' });
  }

  if (!password || typeof password !== 'string' || password.trim() === '') {
    return res.status(400).json({ message: 'Mật khẩu không được để trống.' });
  }

  const trimmedUsername = username.trim();
  if (trimmedUsername.length < 3 || trimmedUsername.length > 50) {
    return res.status(400).json({ message: 'Tên đăng nhập phải từ 3 đến 50 ký tự.' });
  }

  req.body.username = trimmedUsername;
  req.body.password = password.trim();

  next();
}

module.exports = validateLogin;
