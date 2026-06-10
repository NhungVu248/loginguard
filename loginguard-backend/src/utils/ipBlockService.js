// UC08 – Kiểm tra IP có trong danh sách chặn không
const { Op } = require('sequelize');
const BlockedIP = require('../models/BlockedIP');

function isValidIP(ip) {
  if (!ip || typeof ip !== 'string') return false;
  const s = ip.trim();
  // IPv4 (tuỳ chọn CIDR /xx)
  const v4 = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/;
  if (v4.test(s)) {
    const [addr] = s.split('/');
    return addr.split('.').every(p => parseInt(p) <= 255);
  }
  // IPv6 đơn giản
  return /^[0-9a-fA-F:]+$/.test(s) && s.includes(':');
}

async function isBlocked(ip) {
  if (!ip) return false;

  // BR3: whitelist từ env được ưu tiên tuyệt đối
  const trusted = (process.env.TRUSTED_IPS || '').split(',').map(x => x.trim()).filter(Boolean);
  if (trusted.includes(ip)) return false;

  try {
    const now = new Date();
    const block = await BlockedIP.findOne({
      where: {
        ip_address: ip,
        is_active: true,
        [Op.or]: [
          { is_temporary: false },
          { is_temporary: true, expires_at: { [Op.gt]: now } },
        ],
      },
    });
    return !!block;
  } catch {
    // DB lỗi → không chặn nhầm người dùng
    return false;
  }
}

// Tự động vô hiệu hoá các block tạm thời đã hết hạn (gọi bởi admin list endpoint)
async function cleanupExpired() {
  try {
    await BlockedIP.update(
      { is_active: false },
      { where: { is_temporary: true, expires_at: { [Op.lt]: new Date() }, is_active: true } }
    );
  } catch { /* silent */ }
}

module.exports = { isBlocked, isValidIP, cleanupExpired };
