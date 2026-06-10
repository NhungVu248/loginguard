require('dotenv').config();
const mysql = require('mysql2/promise');
const app = require('./app');
const { sequelize } = require('./src/config/database');

const PORT = process.env.PORT || 5000;

async function ensureDatabaseExists() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();
  console.log(`Database '${process.env.DB_NAME}' đã sẵn sàng.`);
}

async function start() {
  try {
    await ensureDatabaseExists();
    await sequelize.authenticate();
    console.log('Kết nối database thành công.');
    await sequelize.sync({ alter: true });
    console.log('Models đã được đồng bộ.');

    // UC09 – Khởi tạo cấu hình mặc định vào DB (chỉ thêm nếu chưa có)
    const configService = require('./src/utils/configService');
    await configService.seedDefaults();
    console.log('Cấu hình hệ thống đã được khởi tạo.');

    app.listen(PORT, () => console.log(`Server đang chạy tại http://localhost:${PORT}`));
  } catch (err) {
    console.error('Khởi động server thất bại:', err);
    process.exit(1);
  }
}

start();
