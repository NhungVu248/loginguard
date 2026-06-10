const Alert = require('../models/Alert');

// UC14 – Tạo cảnh báo tự động, lỗi không được làm gián đoạn luồng chính
async function createAlert({ user_id, username, alert_type, severity, ip_address, user_agent }) {
  try {
    await Alert.create({ user_id, username, alert_type, severity, ip_address, user_agent });
  } catch (err) {
    console.error('[AlertService] Tạo cảnh báo thất bại:', err.message);
  }
}

module.exports = { createAlert };
