// UC14 – Tạo cảnh báo bảo mật tự động
const { Op } = require('sequelize');
const Alert = require('../models/Alert');

// BR2 – Cửa sổ dedup: không tạo lại cùng loại cảnh báo cho cùng user/IP trong 30 phút
const DEDUP_WINDOW_MS = 30 * 60 * 1000;

/**
 * Tạo cảnh báo, bỏ qua nếu đã có cảnh báo tương tự gần đây (chống nhiễu).
 * Lỗi DB không được ném ra ngoài – UC14 không được làm gián đoạn luồng đăng nhập.
 */
async function createAlert({ user_id, username, alert_type, severity, ip_address, user_agent }) {
  try {
    // UC14 BR2 – Deduplication
    const since = new Date(Date.now() - DEDUP_WINDOW_MS);
    const dupWhere = {
      alert_type,
      created_at: { [Op.gte]: since },
    };

    // Ghép theo user_id nếu có, ngược lại theo ip_address (dành cho ip_blocked / ip_brute_force)
    if (user_id) dupWhere.user_id = user_id;
    else if (ip_address) dupWhere.ip_address = ip_address;

    const existing = await Alert.findOne({ where: dupWhere, attributes: ['id'] });
    if (existing) return; // đã có cảnh báo tương tự – bỏ qua

    // BR1 – Lưu đầy đủ loại, mức độ, ngữ cảnh
    await Alert.create({
      user_id:    user_id  || null,
      username:   username || 'unknown',
      alert_type,
      severity,
      ip_address: ip_address || null,
      user_agent: user_agent || null,
    });
  } catch (err) {
    // UC14 E1 – ghi log lỗi hệ thống, không ném ra ngoài
    console.error('[UC14] Tạo cảnh báo thất bại:', err.message);
  }
}

module.exports = { createAlert };
