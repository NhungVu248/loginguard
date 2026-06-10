const express = require('express');
const router = express.Router();
const { login } = require('../controllers/authController');
const { sendOTP, verifyOTP } = require('../controllers/otpController');
const validateLogin = require('../middleware/validateLogin');

router.post('/login', validateLogin, login);
router.post('/otp/send', sendOTP);
router.post('/otp/verify', verifyOTP);

module.exports = router;
