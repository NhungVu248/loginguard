const { Op } = require('sequelize');
const User = require('../models/User');
const LoginLog = require('../models/LoginLog');
const Alert = require('../models/Alert');
const AdminActionLog = require('../models/AdminActionLog');

const DEFAULT_LOCK_MINUTES = parseInt(process.env.LOCK_DURATION_MINUTES) || 30;

// ───────────────────────────── Helpers ─────────────────────────────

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

// ───────────────── UC05 – Log toàn hệ thống ─────────────────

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

    return res.json({
      logs: rows,
      pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

// UC05 – Xuất CSV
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
      [l.id, l.username_attempted, l.ip_address || '', (l.user_agent || '').replace(/,/g, ';'), l.status, l.risk_score,
       new Date(l.created_at).toLocaleString('vi-VN')].join(',')
    );
    const csv = [header, ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="login_logs_${Date.now()}.csv"`);
    return res.send('﻿' + csv); // BOM cho Excel
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi xuất dữ liệu.' });
  }
}

// ───────────────── UC06 – Cảnh báo ─────────────────

async function getAlerts(req, res) {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
  const where = {};
  if (req.query.status)   where.status   = req.query.status;
  if (req.query.severity) where.severity = req.query.severity;
  if (req.query.type)     where.alert_type = req.query.type;

  try {
    const { sequelize } = require('../config/database');
    const { rows, count } = await Alert.findAndCountAll({
      where,
      // BR2: 'new' lên đầu, sau đó theo thời gian giảm dần
      order: [
        [sequelize.literal("FIELD(status,'new','reviewing','closed')")],
        ['created_at', 'DESC'],
      ],
      limit,
      offset: (page - 1) * limit,
    });
    return res.json({
      alerts: rows,
      pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

async function updateAlertStatus(req, res) {
  const { id } = req.params;
  const { status, admin_note } = req.body;
  const VALID = ['new', 'reviewing', 'closed'];
  if (!VALID.includes(status)) {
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

// ───────────────── UC07 – Quản lý người dùng ─────────────────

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
    return res.json({
      users: rows,
      pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
    });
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

  // BR4: Admin không thể tự khóa chính mình
  if (targetId === req.user.userId) {
    return res.status(400).json({ message: 'Không thể tự khóa tài khoản của chính mình.' });
  }

  try {
    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ message: 'Người dùng không tồn tại.' });

    // E1: Đã ở trạng thái này rồi
    if (user.is_locked && user.lock_type === lock_type) {
      return res.status(400).json({ message: `Tài khoản đã bị khóa ${lock_type === 'permanent' ? 'vĩnh viễn' : 'tạm thời'}.` });
    }

    const mins = parseInt(duration_minutes) || DEFAULT_LOCK_MINUTES;
    await user.update({
      is_locked: true,
      lock_type,
      locked_until: lock_type === 'temporary' ? new Date(Date.now() + mins * 60000) : null,
      force_logout_at: new Date(), // BR3: vô hiệu tức thì mọi phiên đang hoạt động
    });

    // BR1: Ghi log hành động
    await AdminActionLog.create({
      admin_id: req.user.userId,
      admin_username: req.user.username,
      action_type: lock_type === 'permanent' ? 'lock_permanent' : 'lock_temporary',
      target_user_id: user.id,
      target_username: user.username,
      reason: reason.trim(),
      lock_duration_minutes: lock_type === 'temporary' ? mins : null,
    });

    return res.json({ message: `Đã khóa tài khoản "${user.username}" thành công.` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' }); // E3
  }
}

async function unlockUser(req, res) {
  const targetId = parseInt(req.params.id);
  const { reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ message: 'Vui lòng nhập lý do mở khóa.' });

  try {
    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ message: 'Người dùng không tồn tại.' });

    if (!user.is_locked) {
      return res.status(400).json({ message: 'Tài khoản này hiện không bị khóa.' }); // E1
    }

    // 5a: Đặt lại bộ đếm sai
    await user.update({ is_locked: false, lock_type: null, locked_until: null, failed_attempts: 0 });

    await AdminActionLog.create({
      admin_id: req.user.userId,
      admin_username: req.user.username,
      action_type: 'unlock',
      target_user_id: user.id,
      target_username: user.username,
      reason: reason.trim(),
    });

    return res.json({ message: `Đã mở khóa tài khoản "${user.username}" thành công.` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

// ───────────────── Dashboard stats ─────────────────

async function getStats(req, res) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  try {
    const [totalUsers, lockedUsers, loginsToday, failedToday, newAlerts] = await Promise.all([
      User.count(),
      User.count({ where: { is_locked: true } }),
      LoginLog.count({ where: { created_at: { [Op.gte]: today } } }),
      LoginLog.count({ where: { status: 'failed', created_at: { [Op.gte]: today } } }),
      Alert.count({ where: { status: 'new' } }),
    ]);
    return res.json({ totalUsers, activeUsers: totalUsers - lockedUsers, lockedUsers, loginsToday, failedToday, newAlerts });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Lỗi hệ thống.' });
  }
}

module.exports = { getSystemLogs, exportLogs, getAlerts, updateAlertStatus, getUsers, lockUser, unlockUser, getStats };
