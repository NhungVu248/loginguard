const { Op } = require('sequelize');
const User           = require('../models/User');
const LoginLog       = require('../models/LoginLog');
const Alert          = require('../models/Alert');
const AdminActionLog = require('../models/AdminActionLog');
const BlockedIP      = require('../models/BlockedIP');
const SystemConfig   = require('../models/SystemConfig');
const ConfigHistory  = require('../models/ConfigHistory');
const configService  = require('../utils/configService');
const { isValidIP, cleanupExpired } = require('../utils/ipBlockService');

// ────────────────────────────── Helpers ──────────────────────────────

function buildLogWhere(q) {
  const where = {};
  if (q.username) where.username_attempted = { [Op.like]: `%${q.username}%` };
  if (q.status)   where.status = q.status;
  if (q.ip)       where.ip_address = { [Op.like]: `%${q.ip}%` };
  if (q.min_risk) where.risk_score = { [Op.gte]: parseInt(q.min_risk) };
  if (q.from || q.to) {
    where.created_at = {};
    if (q.from) where.created_at[Op.gte] = new Date(q.from + 'T00:00:00');
    if (q.to)   where.created_at[Op.lte] = new Date(q.to   + 'T23:59:59');
  }
  return where;
}

// ────────────────────── UC05 – Log toàn hệ thống ──────────────────────

async function getSystemLogs(req, res) {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
  const where = buildLogWhere(req.query);
  try {
    const { rows, count } = await LoginLog.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit,
      offset: (page - 1) * limit,
      attributes: ['id', 'username_attempted', 'ip_address', 'user_agent', 'status', 'risk_score', 'created_at'],
    });
    return res.json({ logs: rows, pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

async function exportLogs(req, res) {
  const where = buildLogWhere(req.query);
  try {
    const logs = await LoginLog.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: 10000,
      attributes: ['id', 'username_attempted', 'ip_address', 'user_agent', 'status', 'risk_score', 'created_at'],
    });
    const header = 'ID,Tên đăng nhập,Địa chỉ IP,Thiết bị,Trạng thái,Điểm rủi ro,Thời gian';
    const rows = logs.map(l =>
      [l.id, l.username_attempted, l.ip_address || '', (l.user_agent || '').replace(/,/g, ';'),
       l.status, l.risk_score, new Date(l.created_at).toLocaleString('vi-VN')].join(',')
    );
    const csv = [header, ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="login_logs_${Date.now()}.csv"`);
    return res.send('﻿' + csv);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi xuất dữ liệu.' });
  }
}

// ────────────────────── UC06 – Cảnh báo ──────────────────────

async function getAlerts(req, res) {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
  const where = {};
  if (req.query.status)   where.status     = req.query.status;
  if (req.query.severity) where.severity   = req.query.severity;
  if (req.query.type)     where.alert_type = req.query.type;
  try {
    const { sequelize } = require('../config/database');
    const { rows, count } = await Alert.findAndCountAll({
      where,
      order: [
        [sequelize.literal("FIELD(status,'new','reviewing','closed')")],
        ['created_at', 'DESC'],
      ],
      limit,
      offset: (page - 1) * limit,
    });
    return res.json({ alerts: rows, pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

async function updateAlertStatus(req, res) {
  const { id } = req.params;
  const { status, admin_note } = req.body;
  if (!['new', 'reviewing', 'closed'].includes(status)) {
    return res.status(400).json({ message: 'Trạng thái không hợp lệ.' });
  }
  try {
    const alert = await Alert.findByPk(id);
    if (!alert) return res.status(404).json({ message: 'Cảnh báo không tồn tại.' });
    await alert.update({ status, admin_note: admin_note?.trim() || alert.admin_note });
    return res.json({ message: 'Cập nhật cảnh báo thành công.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

// ────────────────────── UC07 – Quản lý người dùng ──────────────────────

async function getUsers(req, res) {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
  const where = {};
  if (req.query.search) {
    where[Op.or] = [
      { username: { [Op.like]: `%${req.query.search}%` } },
      { email:    { [Op.like]: `%${req.query.search}%` } },
    ];
  }
  if (req.query.is_locked === 'true')  where.is_locked = true;
  if (req.query.is_locked === 'false') where.is_locked = false;
  try {
    const { rows, count } = await User.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit,
      offset: (page - 1) * limit,
      attributes: ['id', 'username', 'email', 'role', 'is_locked', 'lock_type', 'failed_attempts', 'locked_until', 'created_at'],
    });
    return res.json({ users: rows, pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

async function lockUser(req, res) {
  const targetId = parseInt(req.params.id);
  const { lock_type, duration_minutes, reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ message: 'Vui lòng nhập lý do khóa.' });
  if (!['temporary', 'permanent'].includes(lock_type))
    return res.status(400).json({ message: 'Loại khóa không hợp lệ.' });
  if (targetId === req.user.userId)
    return res.status(400).json({ message: 'Không thể tự khóa tài khoản của chính mình.' });
  try {
    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ message: 'Người dùng không tồn tại.' });
    if (user.is_locked && user.lock_type === lock_type)
      return res.status(400).json({ message: `Tài khoản đã bị khóa ${lock_type === 'permanent' ? 'vĩnh viễn' : 'tạm thời'}.` });

    const lockMins = parseInt(duration_minutes) || await configService.get('LOCK_DURATION_MINUTES');
    await user.update({
      is_locked: true, lock_type,
      locked_until: lock_type === 'temporary' ? new Date(Date.now() + lockMins * 60000) : null,
      force_logout_at: new Date(),
    });
    await AdminActionLog.create({
      admin_id: req.user.userId, admin_username: req.user.username,
      action_type: lock_type === 'permanent' ? 'lock_permanent' : 'lock_temporary',
      target_user_id: user.id, target_username: user.username,
      reason: reason.trim(), lock_duration_minutes: lock_type === 'temporary' ? lockMins : null,
    });
    return res.json({ message: `Đã khóa tài khoản "${user.username}" thành công.` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

async function unlockUser(req, res) {
  const targetId = parseInt(req.params.id);
  const { reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ message: 'Vui lòng nhập lý do mở khóa.' });
  try {
    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ message: 'Người dùng không tồn tại.' });
    if (!user.is_locked) return res.status(400).json({ message: 'Tài khoản này hiện không bị khóa.' });
    await user.update({ is_locked: false, lock_type: null, locked_until: null, failed_attempts: 0 });
    await AdminActionLog.create({
      admin_id: req.user.userId, admin_username: req.user.username, action_type: 'unlock',
      target_user_id: user.id, target_username: user.username, reason: reason.trim(),
    });
    return res.json({ message: `Đã mở khóa tài khoản "${user.username}" thành công.` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

// ────────────────────── UC08 – Quản lý IP bị chặn ──────────────────────

async function getBlockedIPs(req, res) {
  const page       = Math.max(1, parseInt(req.query.page) || 1);
  const limit      = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
  const activeOnly = req.query.active_only !== 'false'; // mặc định chỉ hiện active

  // Tự động vô hiệu hoá các block tạm thời đã hết hạn
  await cleanupExpired();

  const where = activeOnly ? { is_active: true } : {};
  try {
    const { rows, count } = await BlockedIP.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });
    return res.json({ ips: rows, pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' }); // E4
  }
}

async function addBlockedIP(req, res) {
  const { ip_address, reason, is_temporary, duration_hours } = req.body;

  // E1: Kiểm tra định dạng IP
  if (!ip_address?.trim() || !isValidIP(ip_address.trim())) {
    return res.status(400).json({ message: 'Địa chỉ IP không đúng định dạng.' });
  }
  if (!reason?.trim()) return res.status(400).json({ message: 'Vui lòng nhập lý do chặn.' });

  // E3: Kiểm tra whitelist
  const trusted = (process.env.TRUSTED_IPS || '').split(',').map(x => x.trim()).filter(Boolean);
  if (trusted.includes(ip_address.trim())) {
    return res.status(400).json({ message: 'IP này nằm trong danh sách tin cậy và không thể bị chặn.' });
  }

  try {
    // E2: Kiểm tra trùng lặp
    const existing = await BlockedIP.findOne({ where: { ip_address: ip_address.trim(), is_active: true } });
    if (existing) return res.status(409).json({ message: 'IP này đã có trong danh sách chặn.' });

    const hours = Math.max(1, Math.min(8760, parseInt(duration_hours) || 24));
    const expires_at = is_temporary ? new Date(Date.now() + hours * 3600000) : null;

    await BlockedIP.create({
      ip_address: ip_address.trim(),
      reason: reason.trim(),
      is_temporary: !!is_temporary,
      expires_at,
      is_active: true,
      created_by_id: req.user.userId,
      created_by_username: req.user.username,
    });

    // BR2: Ghi log hành động
    await AdminActionLog.create({
      admin_id: req.user.userId, admin_username: req.user.username,
      action_type: 'block_ip',
      reason: `Chặn IP ${ip_address.trim()}: ${reason.trim()}`,
    });

    return res.status(201).json({ message: `Đã chặn IP ${ip_address.trim()} thành công.` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi cập nhật danh sách chặn.' }); // E4
  }
}

async function unblockIP(req, res) {
  const { id } = req.params;
  try {
    const ip = await BlockedIP.findByPk(id);
    if (!ip) return res.status(404).json({ message: 'Không tìm thấy bản ghi IP.' });
    if (!ip.is_active) return res.status(400).json({ message: 'IP này không đang bị chặn.' });

    await ip.update({ is_active: false });

    // BR2: Ghi log hành động
    await AdminActionLog.create({
      admin_id: req.user.userId, admin_username: req.user.username,
      action_type: 'unblock_ip',
      reason: `Gỡ chặn IP ${ip.ip_address}`,
    });

    return res.json({ message: `Đã gỡ chặn IP ${ip.ip_address}.` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

// ────────────────────── UC09 – Cấu hình hệ thống ──────────────────────

async function getConfig(req, res) {
  try {
    const rows = await SystemConfig.findAll({ order: [['config_key', 'ASC']] });
    // Merge với DEFAULTS để luôn trả đủ 7 tham số
    const result = Object.entries(configService.DEFAULTS).map(([key, meta]) => {
      const row = rows.find(r => r.config_key === key);
      return {
        config_key:  key,
        config_value: row ? row.config_value : String(meta.value),
        description:  meta.desc,
        data_type:    meta.type,
        min_value:    meta.min,
        max_value:    meta.max,
        updated_by_username: row?.updated_by_username || null,
        updated_at:   row?.updated_at || null,
      };
    });
    return res.json({ configs: result });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

async function updateConfig(req, res) {
  const { updates } = req.body; // [{ key, value }, ...]
  if (!Array.isArray(updates) || updates.length === 0) {
    return res.status(400).json({ message: 'Không có tham số nào để cập nhật.' });
  }

  // E1/E2: Validate tất cả trước khi lưu
  for (const { key, value } of updates) {
    const meta = configService.DEFAULTS[key];
    if (!meta) return res.status(400).json({ message: `Khóa cấu hình '${key}' không hợp lệ.` });
    if (meta.type === 'number') {
      const num = Number(value);
      if (isNaN(num) || num < meta.min || num > meta.max) {
        return res.status(400).json({ message: `'${key}' phải là số từ ${meta.min} đến ${meta.max}.` });
      }
    }
  }

  // Kiểm tra xung đột ngưỡng (E2)
  const updMap = Object.fromEntries(updates.map(u => [u.key, Number(u.value)]));
  const getVal = async (k) => updMap[k] ?? await configService.get(k);
  const medium = await getVal('RISK_SCORE_MEDIUM_THRESHOLD');
  const high   = await getVal('RISK_SCORE_HIGH_THRESHOLD');
  if (medium >= high) {
    return res.status(400).json({ message: 'Ngưỡng rủi ro trung bình phải nhỏ hơn ngưỡng cao.' });
  }

  try {
    for (const { key, value } of updates) {
      const meta = configService.DEFAULTS[key];
      const current = await SystemConfig.findOne({ where: { config_key: key } });
      const oldValue = current?.config_value ?? String(meta.value);

      await SystemConfig.upsert({
        config_key: key,
        config_value: String(value),
        description: meta.desc,
        data_type: meta.type,
        min_value: meta.min,
        max_value: meta.max,
        updated_by_id: req.user.userId,
        updated_by_username: req.user.username,
      });

      // BR2: Lưu lịch sử thay đổi
      if (oldValue !== String(value)) {
        await ConfigHistory.create({
          config_key: key,
          old_value: oldValue,
          new_value: String(value),
          changed_by_id: req.user.userId,
          changed_by_username: req.user.username,
        });
      }
    }

    // BR3: Cấu hình mới áp dụng cho các lần đăng nhập tiếp theo
    configService.invalidate();

    return res.json({ message: 'Cấu hình đã được cập nhật thành công.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi khi lưu cấu hình. Giữ nguyên cấu hình cũ.' }); // E3
  }
}

async function resetConfig(req, res) {
  try {
    // 3a: Xoá config DB, seed lại mặc định
    await SystemConfig.destroy({ where: {} });
    await configService.seedDefaults();

    await ConfigHistory.create({
      config_key: 'ALL',
      old_value: 'custom',
      new_value: 'default',
      changed_by_id: req.user.userId,
      changed_by_username: req.user.username,
    });

    return res.json({ message: 'Đã khôi phục cấu hình mặc định thành công.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

async function getConfigHistory(req, res) {
  try {
    const history = await ConfigHistory.findAll({
      order: [['created_at', 'DESC']],
      limit: 100,
    });
    return res.json({ history });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

// ────────────────────── Dashboard stats ──────────────────────

async function getStats(req, res) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  try {
    const [totalUsers, lockedUsers, loginsToday, failedToday, newAlerts, activeBlocks] = await Promise.all([
      User.count(),
      User.count({ where: { is_locked: true } }),
      LoginLog.count({ where: { created_at: { [Op.gte]: today } } }),
      LoginLog.count({ where: { status: 'failed', created_at: { [Op.gte]: today } } }),
      Alert.count({ where: { status: 'new' } }),
      BlockedIP.count({ where: { is_active: true } }),
    ]);
    return res.json({ totalUsers, activeUsers: totalUsers - lockedUsers, lockedUsers, loginsToday, failedToday, newAlerts, activeBlocks });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

module.exports = {
  getSystemLogs, exportLogs,
  getAlerts, updateAlertStatus,
  getUsers, lockUser, unlockUser,
  getBlockedIPs, addBlockedIP, unblockIP,
  getConfig, updateConfig, resetConfig, getConfigHistory,
  getStats,
};
