// UC13 – Phát hiện đăng nhập từ thiết bị / IP mới
const { Op } = require('sequelize');
const LoginLog = require('../models/LoginLog');
const configService = require('./configService');

/**
 * So sánh IP và user-agent hiện tại với lịch sử đăng nhập thành công của user.
 * BR1: quen thuộc = từng đăng nhập thành công trong DEVICE_KNOWN_DAYS ngày qua.
 * E1: Chưa có lịch sử → coi là mới.
 * E2: DB lỗi → coi là mới (thiên về an toàn – UC11 BR2).
 */
async function detectDevice(userId, ip, userAgent) {
  try {
    const days = await configService.get('DEVICE_KNOWN_DAYS');
    const since = new Date(Date.now() - days * 86400000);

    const [knownIP, knownDevice] = await Promise.all([
      LoginLog.findOne({
        where: {
          user_id: userId,
          ip_address: ip,
          status: 'success',
          created_at: { [Op.gte]: since },
        },
        attributes: ['id'],
      }),
      LoginLog.findOne({
        where: {
          user_id: userId,
          user_agent: userAgent,
          status: 'success',
          created_at: { [Op.gte]: since },
        },
        attributes: ['id'],
      }),
    ]);

    return { isNewIP: !knownIP, isNewDevice: !knownDevice };
  } catch {
    // UC13 E2 – thiên về an toàn
    return { isNewIP: true, isNewDevice: true };
  }
}

module.exports = { detectDevice };
