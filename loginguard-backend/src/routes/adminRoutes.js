const express = require('express');
const router = express.Router();
const authMiddleware  = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const ctrl = require('../controllers/adminController');

// Tất cả route admin đều cần JWT hợp lệ VÀ quyền admin
router.use(authMiddleware, adminMiddleware);

router.get('/stats',              ctrl.getStats);
router.get('/logs',               ctrl.getSystemLogs);
router.get('/logs/export',        ctrl.exportLogs);
router.get('/alerts',             ctrl.getAlerts);
router.patch('/alerts/:id',       ctrl.updateAlertStatus);
router.get('/users',              ctrl.getUsers);
router.post('/users/:id/lock',    ctrl.lockUser);
router.post('/users/:id/unlock',  ctrl.unlockUser);

module.exports = router;
