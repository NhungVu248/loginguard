const express = require('express');
const router = express.Router();
const authMiddleware  = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const ctrl = require('../controllers/adminController');

router.use(authMiddleware, adminMiddleware);

// UC05 – Log hệ thống
router.get('/stats',              ctrl.getStats);
router.get('/logs',               ctrl.getSystemLogs);
router.get('/logs/export',        ctrl.exportLogs);

// UC06 – Cảnh báo
router.get('/alerts',             ctrl.getAlerts);
router.patch('/alerts/:id',       ctrl.updateAlertStatus);

// UC07 – Người dùng
router.get('/users',              ctrl.getUsers);
router.post('/users/:id/lock',    ctrl.lockUser);
router.post('/users/:id/unlock',  ctrl.unlockUser);

// UC08 – Quản lý IP bị chặn
router.get('/ips',                ctrl.getBlockedIPs);
router.post('/ips',               ctrl.addBlockedIP);
router.delete('/ips/:id',         ctrl.unblockIP);

// UC09 – Cấu hình luật phát hiện bất thường
router.get('/config',             ctrl.getConfig);
router.put('/config',             ctrl.updateConfig);
router.post('/config/reset',      ctrl.resetConfig);
router.get('/config/history',     ctrl.getConfigHistory);

module.exports = router;
