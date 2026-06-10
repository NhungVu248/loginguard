const nodemailer = require('nodemailer');

function createTransporter() {
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

async function sendOTPEmail(to, otp, expiresMinutes) {
  const transporter = createTransporter();

  if (!transporter) {
    // Chế độ dev: in ra console thay vì gửi email thật
    console.log(`\n[DEV] ========== OTP ==========`);
    console.log(`  Email  : ${to}`);
    console.log(`  Mã OTP : ${otp}`);
    console.log(`  Hết hạn: ${expiresMinutes} phút`);
    console.log(`==============================\n`);
    return;
  }

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || '"LoginGuard" <noreply@loginguard.com>',
    to,
    subject: '[LoginGuard] Mã xác minh đăng nhập',
    html: `
      <div style="font-family:'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="color:#0f3460">🛡️ Xác minh đăng nhập LoginGuard</h2>
        <p>Mã OTP của bạn là:</p>
        <div style="font-size:40px;font-weight:700;letter-spacing:10px;color:#0f3460;padding:16px 0">
          ${otp}
        </div>
        <p>Mã có hiệu lực trong <strong>${expiresMinutes} phút</strong>. Không chia sẻ mã này với bất kỳ ai.</p>
        <p style="color:#9ca3af;font-size:12px;margin-top:24px">
          Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này.
        </p>
      </div>
    `,
  });
}

module.exports = { sendOTPEmail };
