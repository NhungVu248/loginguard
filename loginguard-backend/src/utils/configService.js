// UC09 – Cache cấu hình từ DB, fallback về giá trị mặc định / env
const SystemConfig = require('../models/SystemConfig');

const DEFAULTS = {
  MAX_LOGIN_ATTEMPTS:          { value: 5,   type: 'number', min: 1,  max: 20,   desc: 'Số lần đăng nhập sai tối đa trước khi khóa tài khoản' },
  LOCK_DURATION_MINUTES:       { value: 30,  type: 'number', min: 1,  max: 1440, desc: 'Thời gian khóa tạm thời (phút)' },
  RISK_SCORE_MEDIUM_THRESHOLD: { value: 30,  type: 'number', min: 1,  max: 99,   desc: 'Ngưỡng điểm rủi ro mức trung bình – yêu cầu xác minh OTP' },
  RISK_SCORE_HIGH_THRESHOLD:   { value: 60,  type: 'number', min: 1,  max: 100,  desc: 'Ngưỡng điểm rủi ro mức cao' },
  OTP_EXPIRES_SECONDS:         { value: 300, type: 'number', min: 60, max: 3600, desc: 'Thời gian hiệu lực OTP (giây)' },
  OTP_MAX_ATTEMPTS:            { value: 3,   type: 'number', min: 1,  max: 10,   desc: 'Số lần nhập sai OTP tối đa' },
  OTP_MAX_RESEND:              { value: 3,   type: 'number', min: 1,  max: 10,   desc: 'Số lần gửi lại OTP tối đa trong 1 giờ' },
  // UC13 – phát hiện thiết bị/IP mới
  DEVICE_KNOWN_DAYS:           { value: 90,  type: 'number', min: 1,  max: 365,  desc: 'Số ngày nhớ thiết bị/IP đã đăng nhập thành công' },
  // UC12 – phát hiện brute-force theo IP
  IP_BRUTE_FORCE_WINDOW_MIN:   { value: 15,  type: 'number', min: 1,  max: 60,   desc: 'Cửa sổ thời gian (phút) phát hiện brute-force theo IP' },
  IP_BRUTE_FORCE_MULTIPLIER:   { value: 3,   type: 'number', min: 1,  max: 10,   desc: 'Hệ số nhân ngưỡng MAX_LOGIN_ATTEMPTS cho phát hiện brute-force IP' },
};

let cache = null; // null = chưa load

async function _load() {
  try {
    const rows = await SystemConfig.findAll();
    const base = Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, v.value]));
    for (const row of rows) {
      base[row.config_key] = row.data_type === 'number' ? Number(row.config_value) : row.config_value;
    }
    cache = base;
  } catch {
    // DB chưa sẵn sàng – dùng defaults
    cache = Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, v.value]));
  }
}

async function get(key) {
  if (!cache) await _load();
  return cache[key] ?? DEFAULTS[key]?.value;
}

// Gọi sau khi cập nhật cấu hình để các request tiếp theo lấy giá trị mới
function invalidate() { cache = null; }

// Khởi tạo giá trị mặc định vào DB nếu chưa có (BR3 – không hồi tố)
async function seedDefaults() {
  for (const [key, meta] of Object.entries(DEFAULTS)) {
    await SystemConfig.findOrCreate({
      where: { config_key: key },
      defaults: {
        config_value: String(meta.value),
        description: meta.desc,
        data_type: meta.type,
        min_value: meta.min,
        max_value: meta.max,
      },
    });
  }
  invalidate();
}

module.exports = { get, invalidate, seedDefaults, DEFAULTS };
