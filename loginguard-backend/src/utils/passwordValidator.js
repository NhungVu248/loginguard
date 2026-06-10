const RULES = [
  { id: 'length',    label: 'Ít nhất 8 ký tự',             test: p => p.length >= 8 },
  { id: 'upper',     label: 'Có ít nhất 1 chữ hoa (A–Z)',  test: p => /[A-Z]/.test(p) },
  { id: 'lower',     label: 'Có ít nhất 1 chữ thường (a–z)', test: p => /[a-z]/.test(p) },
  { id: 'digit',     label: 'Có ít nhất 1 chữ số (0–9)',   test: p => /[0-9]/.test(p) },
  { id: 'special',   label: 'Có ít nhất 1 ký tự đặc biệt (!@#$…)', test: p => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(p) },
];

// Trả về thông báo lỗi đầu tiên, hoặc null nếu hợp lệ
function validatePasswordStrength(password) {
  for (const rule of RULES) {
    if (!rule.test(password)) return `Mật khẩu phải ${rule.label.toLowerCase()}.`;
  }
  return null;
}

module.exports = { validatePasswordStrength, RULES };
