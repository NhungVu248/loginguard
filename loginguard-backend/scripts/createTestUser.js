// Chạy một lần: node scripts/createTestUser.js
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcrypt');
const { sequelize } = require('../src/config/database');
const User = require('../src/models/User');

async function seed() {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });

  const users = [
    { username: 'testuser', email: 'test@loginguard.com',  password: 'Test@123',  role: 'user' },
    { username: 'admin',    email: 'admin@loginguard.com', password: 'Admin@123', role: 'admin' },
  ];

  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 10);
    const [, created] = await User.findOrCreate({
      where: { username: u.username },
      defaults: { email: u.email, password_hash: hash, role: u.role },
    });
    console.log(`${created ? '✓ Tạo mới' : '- Đã tồn tại'}: ${u.username} / ${u.password} (${u.role})`);
  }

  await sequelize.close();
}

seed().catch(err => { console.error(err); process.exit(1); });
