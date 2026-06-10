const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { getLoginHistory, changePassword } = require('../controllers/userController');

router.use(authMiddleware); // tất cả route bên dưới đều cần JWT hợp lệ

router.get('/login-history', getLoginHistory);
router.put('/change-password', changePassword);

module.exports = router;
