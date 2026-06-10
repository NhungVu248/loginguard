/**
 * Seed dữ liệu mẫu toàn hệ thống LoginGuard
 * Chạy: node scripts/seedData.js
 * Chạy lại an toàn: dữ liệu user dùng findOrCreate; logs/alerts thêm mới mỗi lần.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const mysql   = require('mysql2/promise');
const bcrypt  = require('bcrypt');
const { sequelize } = require('../src/config/database');

const User           = require('../src/models/User');
const LoginLog       = require('../src/models/LoginLog');
const Alert          = require('../src/models/Alert');
const BlockedIP      = require('../src/models/BlockedIP');
const AdminActionLog = require('../src/models/AdminActionLog');
const configService  = require('../src/utils/configService');

// ─── Helpers ──────────────────────────────────────────────────────────────────

const daysAgo = (n, hour = 9, min = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, min, 0, 0);
  return d;
};

// IP mẫu
const IP = {
  office:    '10.0.0.1',
  home:      '192.168.1.100',
  mobile:    '192.168.1.200',
  blocked1:  '10.20.30.40',    // Malicious
  blocked2:  '192.168.100.50', // Suspicious
  unknown1:  '203.0.113.42',   // IP lạ (trigger new device)
  unknown2:  '198.51.100.77',  // IP lạ khác
};

// User-agent mẫu
const UA = {
  chrome:  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  mobile:  'Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  safari:  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
};

// ─── Ensure DB ────────────────────────────────────────────────────────────────

async function ensureDB() {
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
}

// ─── Seed Users ───────────────────────────────────────────────────────────────

async function seedUsers() {
  console.log('\n👤 Seed Users...');

  const list = [
    { username: 'admin',       email: 'admin@loginguard.com',      password: 'Admin@123', role: 'admin',  note: 'Quản trị viên' },
    { username: 'testuser',    email: 'test@loginguard.com',        password: 'Test@123',  role: 'user',   note: 'Người dùng test' },
    { username: 'nguyen_van_a',email: 'nva@loginguard.com',         password: 'Test@123',  role: 'user',   note: 'Bị khóa tạm thời' },
    { username: 'tran_thi_b',  email: 'ttb@loginguard.com',         password: 'Test@123',  role: 'user',   note: 'Bị khóa vĩnh viễn' },
    { username: 'le_van_c',    email: 'lvc@loginguard.com',         password: 'Test@123',  role: 'user',   note: 'Hoạt động bình thường' },
    { username: 'pham_thi_d',  email: 'ptd@loginguard.com',         password: 'Test@123',  role: 'user',   note: 'Đăng nhập từ thiết bị mới' },
    { username: 'hoang_van_e', email: 'hve@loginguard.com',         password: 'Test@123',  role: 'user',   note: 'Có nhiều lần thử sai' },
  ];

  const created = {};

  for (const u of list) {
    const hash = await bcrypt.hash(u.password, 10);

    // Xác định trạng thái khoá
    let extra = {};
    if (u.username === 'nguyen_van_a') {
      extra = { is_locked: true, lock_type: 'temporary', locked_until: new Date(Date.now() + 60 * 60000), failed_attempts: 5 };
    } else if (u.username === 'tran_thi_b') {
      extra = { is_locked: true, lock_type: 'permanent', failed_attempts: 5 };
    } else if (u.username === 'hoang_van_e') {
      extra = { failed_attempts: 3 };
    }

    const [user, wasCreated] = await User.findOrCreate({
      where: { username: u.username },
      defaults: { email: u.email, password_hash: hash, role: u.role, ...extra },
    });

    created[u.username] = user;
    console.log(`  ${wasCreated ? '✓ Tạo' : '~ Tồn tại'}: ${u.username} / ${u.password} → ${u.note}`);
  }

  return created;
}

// ─── Seed Login Logs ──────────────────────────────────────────────────────────

async function seedLoginLogs(users) {
  console.log('\n📋 Seed Login Logs (~80 bản ghi)...');

  const logs = [];

  const u = users;

  // ── testuser: đăng nhập thường xuyên từ văn phòng ──
  for (let i = 30; i >= 1; i--) {
    logs.push({ user_id: u.testuser.id, username_attempted: 'testuser', ip_address: IP.office, user_agent: UA.chrome, status: 'success', risk_score: 0, created_at: daysAgo(i, 8, 30) });
  }
  // testuser: vài lần đăng nhập khuya (trigger giờ bất thường)
  logs.push({ user_id: u.testuser.id, username_attempted: 'testuser', ip_address: IP.home, user_agent: UA.chrome, status: 'otp_required', risk_score: 35, created_at: daysAgo(5, 2, 15) });
  logs.push({ user_id: u.testuser.id, username_attempted: 'testuser', ip_address: IP.home, user_agent: UA.chrome, status: 'success',      risk_score: 20, created_at: daysAgo(3, 1, 50) });
  // testuser: đăng nhập từ thiết bị mới
  logs.push({ user_id: u.testuser.id, username_attempted: 'testuser', ip_address: IP.unknown1, user_agent: UA.safari, status: 'otp_required', risk_score: 70, created_at: daysAgo(2, 14, 0) });

  // ── le_van_c: sử dụng điện thoại ──
  for (let i = 20; i >= 1; i -= 2) {
    logs.push({ user_id: u.le_van_c.id, username_attempted: 'le_van_c', ip_address: IP.mobile, user_agent: UA.mobile, status: 'success', risk_score: 0, created_at: daysAgo(i, 7, 45) });
  }
  logs.push({ user_id: u.le_van_c.id, username_attempted: 'le_van_c', ip_address: IP.unknown2, user_agent: UA.mobile, status: 'otp_required', risk_score: 45, created_at: daysAgo(1, 22, 30) });

  // ── pham_thi_d: đăng nhập từ thiết bị/IP mới ──
  logs.push({ user_id: u.pham_thi_d.id, username_attempted: 'pham_thi_d', ip_address: IP.office,   user_agent: UA.chrome,   status: 'success',      risk_score: 0,  created_at: daysAgo(15, 9, 0) });
  logs.push({ user_id: u.pham_thi_d.id, username_attempted: 'pham_thi_d', ip_address: IP.office,   user_agent: UA.chrome,   status: 'success',      risk_score: 0,  created_at: daysAgo(10, 9, 0) });
  logs.push({ user_id: u.pham_thi_d.id, username_attempted: 'pham_thi_d', ip_address: IP.unknown1, user_agent: UA.firefox,  status: 'otp_required', risk_score: 50, created_at: daysAgo(2, 10, 0) });
  logs.push({ user_id: u.pham_thi_d.id, username_attempted: 'pham_thi_d', ip_address: IP.unknown1, user_agent: UA.firefox,  status: 'success',      risk_score: 0,  created_at: daysAgo(1, 10, 0) });

  // ── nguyen_van_a: brute-force – 5 lần sai liên tiếp từ 1 IP ──
  for (let i = 0; i < 5; i++) {
    logs.push({ user_id: u.nguyen_van_a.id, username_attempted: 'nguyen_van_a', ip_address: IP.unknown2, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: new Date(Date.now() - (5 - i) * 120000) });
  }
  logs.push({ user_id: u.nguyen_van_a.id, username_attempted: 'nguyen_van_a', ip_address: IP.unknown2, user_agent: UA.chrome, status: 'account_locked', risk_score: 100, created_at: new Date(Date.now() - 60000) });

  // ── hoang_van_e: 3 lần sai ──
  logs.push({ user_id: u.hoang_van_e.id, username_attempted: 'hoang_van_e', ip_address: IP.home, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: daysAgo(0, 10, 0) });
  logs.push({ user_id: u.hoang_van_e.id, username_attempted: 'hoang_van_e', ip_address: IP.home, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: daysAgo(0, 10, 5) });
  logs.push({ user_id: u.hoang_van_e.id, username_attempted: 'hoang_van_e', ip_address: IP.home, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: daysAgo(0, 10, 10) });

  // ── tran_thi_b: trước khi bị khoá ──
  logs.push({ user_id: u.tran_thi_b.id, username_attempted: 'tran_thi_b', ip_address: IP.office, user_agent: UA.chrome, status: 'success',       risk_score: 0,  created_at: daysAgo(20, 9, 0) });
  logs.push({ user_id: u.tran_thi_b.id, username_attempted: 'tran_thi_b', ip_address: IP.office, user_agent: UA.chrome, status: 'account_locked', risk_score: 100, created_at: daysAgo(5, 11, 0) });

  // ── Tấn công từ IP bị chặn ──
  for (let i = 0; i < 8; i++) {
    logs.push({ username_attempted: `user${i}`, ip_address: IP.blocked1, user_agent: UA.chrome, status: 'blocked_ip', risk_score: 100, created_at: daysAgo(1, 3, i * 5) });
  }

  // ── Kẻ tấn công thử nhiều tài khoản từ 1 IP (IP brute-force) ──
  const victims = ['admin', 'testuser', 'le_van_c', 'pham_thi_d', 'nguyen_van_a', 'random_user', 'root', 'administrator'];
  for (let i = 0; i < victims.length; i++) {
    logs.push({ username_attempted: victims[i], ip_address: IP.blocked2, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: daysAgo(0, 4, i * 3) });
  }

  // ── Tài khoản không tồn tại bị thử ──
  logs.push({ username_attempted: 'hacker123',   ip_address: IP.unknown2, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: daysAgo(3, 5, 0) });
  logs.push({ username_attempted: 'superadmin',  ip_address: IP.unknown2, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: daysAgo(3, 5, 2) });
  logs.push({ username_attempted: 'root',        ip_address: IP.unknown2, user_agent: UA.chrome, status: 'failed', risk_score: 0, created_at: daysAgo(3, 5, 4) });

  await LoginLog.bulkCreate(logs);
  console.log(`  ✓ Đã thêm ${logs.length} bản ghi login log.`);
}

// ─── Seed Alerts ──────────────────────────────────────────────────────────────

async function seedAlerts(users) {
  console.log('\n🔔 Seed Alerts...');

  const existing = await Alert.count();
  if (existing > 0) {
    console.log(`  ~ ${existing} cảnh báo đã tồn tại, thêm mới bổ sung.`);
  }

  const alerts = [
    // Brute-force per-account
    { user_id: u(users,'nguyen_van_a').id, username: 'nguyen_van_a', alert_type: 'brute_force',     severity: 'high',   ip_address: IP.unknown2, user_agent: UA.chrome, status: 'new',       created_at: new Date(Date.now() - 70000) },
    // IP brute-force (nhiều tài khoản từ 1 IP)
    { username: 'admin',                   alert_type: 'ip_brute_force',  severity: 'high',   ip_address: IP.blocked2, user_agent: UA.chrome,  status: 'new',       created_at: daysAgo(0, 4, 24) },
    // High-risk login khuya từ IP lạ
    { user_id: u(users,'testuser').id,     username: 'testuser',    alert_type: 'high_risk_login',  severity: 'high',   ip_address: IP.unknown1, user_agent: UA.safari, status: 'reviewing', created_at: daysAgo(2, 14, 0) },
    { user_id: u(users,'le_van_c').id,     username: 'le_van_c',    alert_type: 'high_risk_login',  severity: 'medium', ip_address: IP.unknown2, user_agent: UA.mobile, status: 'new',       created_at: daysAgo(1, 22, 30) },
    // Thiết bị/IP mới
    { user_id: u(users,'pham_thi_d').id,   username: 'pham_thi_d',  alert_type: 'new_device_login', severity: 'medium', ip_address: IP.unknown1, user_agent: UA.firefox, status: 'closed',   created_at: daysAgo(2, 10, 0) },
    { user_id: u(users,'testuser').id,     username: 'testuser',    alert_type: 'new_device_login', severity: 'medium', ip_address: IP.unknown1, user_agent: UA.safari,  status: 'new',      created_at: daysAgo(2, 14, 0) },
    // IP bị chặn cố truy cập
    { username: 'user0',                   alert_type: 'ip_blocked',       severity: 'high',   ip_address: IP.blocked1, user_agent: UA.chrome, status: 'closed',    created_at: daysAgo(1, 3, 0) },
    { username: 'root',                    alert_type: 'ip_blocked',       severity: 'high',   ip_address: IP.blocked1, user_agent: UA.chrome, status: 'reviewing', created_at: daysAgo(1, 3, 25) },
    // Account bị khoá
    { user_id: u(users,'tran_thi_b').id,   username: 'tran_thi_b',  alert_type: 'brute_force',     severity: 'high',   ip_address: IP.office, user_agent: UA.chrome, status: 'closed',     created_at: daysAgo(5, 11, 0), admin_note: 'Đã khóa vĩnh viễn theo yêu cầu bảo mật.' },
    // Đăng nhập khuya – medium risk
    { user_id: u(users,'testuser').id,     username: 'testuser',    alert_type: 'high_risk_login',  severity: 'medium', ip_address: IP.home, user_agent: UA.chrome, status: 'closed',       created_at: daysAgo(3, 1, 50), admin_note: 'Người dùng xác nhận là đăng nhập hợp lệ.' },
  ];

  await Alert.bulkCreate(alerts);
  console.log(`  ✓ Đã thêm ${alerts.length} cảnh báo.`);
}

function u(users, name) { return users[name] || { id: null }; }

// ─── Seed Blocked IPs ─────────────────────────────────────────────────────────

async function seedBlockedIPs(users) {
  console.log('\n🛡️ Seed Blocked IPs...');

  const list = [
    {
      ip_address: IP.blocked1,
      reason: 'Phát hiện tấn công brute-force hàng loạt – 200+ lần thử trong 1 giờ.',
      is_temporary: false,
      expires_at: null,
      is_active: true,
      created_by_id: users.admin.id,
      created_by_username: 'admin',
      created_at: daysAgo(7, 10, 0),
    },
    {
      ip_address: IP.blocked2,
      reason: 'IP thử đăng nhập vào nhiều tài khoản khác nhau (credential stuffing).',
      is_temporary: true,
      expires_at: new Date(Date.now() + 48 * 3600000), // hết hạn sau 48h
      is_active: true,
      created_by_id: users.admin.id,
      created_by_username: 'admin',
      created_at: daysAgo(0, 4, 30),
    },
    {
      ip_address: '172.16.0.99',
      reason: 'Kiểm tra tạm thời theo yêu cầu bảo mật – đã hết hạn.',
      is_temporary: true,
      expires_at: daysAgo(2, 0, 0), // đã hết hạn
      is_active: false,
      created_by_id: users.admin.id,
      created_by_username: 'admin',
      created_at: daysAgo(5, 9, 0),
    },
  ];

  for (const item of list) {
    const [, created] = await BlockedIP.findOrCreate({
      where: { ip_address: item.ip_address },
      defaults: item,
    });
    console.log(`  ${created ? '✓ Tạo' : '~ Tồn tại'}: ${item.ip_address} (${item.is_active ? (item.is_temporary ? 'tạm thời' : 'vĩnh viễn') : 'đã hết hạn'})`);
  }
}

// ─── Seed Admin Action Logs ───────────────────────────────────────────────────

async function seedAdminActionLogs(users) {
  console.log('\n📝 Seed Admin Action Logs...');

  const existing = await AdminActionLog.count();
  if (existing > 0) {
    console.log(`  ~ ${existing} log hành động đã tồn tại, thêm mới nếu chưa có.`);
    return;
  }

  const logs = [
    {
      admin_id: users.admin.id, admin_username: 'admin',
      action_type: 'lock_temporary',
      target_user_id: users.nguyen_van_a.id, target_username: 'nguyen_van_a',
      reason: 'Phát hiện 5 lần đăng nhập sai liên tiếp từ IP lạ.',
      lock_duration_minutes: 60,
      created_at: new Date(Date.now() - 60000),
    },
    {
      admin_id: users.admin.id, admin_username: 'admin',
      action_type: 'lock_permanent',
      target_user_id: users.tran_thi_b.id, target_username: 'tran_thi_b',
      reason: 'Tài khoản bị xác định là đã bị xâm phạm. Khóa theo yêu cầu của bộ phận bảo mật.',
      lock_duration_minutes: null,
      created_at: daysAgo(5, 11, 5),
    },
    {
      admin_id: users.admin.id, admin_username: 'admin',
      action_type: 'block_ip',
      reason: `Chặn IP ${IP.blocked1}: Tấn công brute-force hàng loạt.`,
      created_at: daysAgo(7, 10, 5),
    },
    {
      admin_id: users.admin.id, admin_username: 'admin',
      action_type: 'unlock',
      target_user_id: users.pham_thi_d.id, target_username: 'pham_thi_d',
      reason: 'Người dùng liên hệ xác nhận đăng nhập hợp lệ.',
      created_at: daysAgo(1, 9, 30),
    },
    {
      admin_id: users.admin.id, admin_username: 'admin',
      action_type: 'block_ip',
      reason: `Chặn IP ${IP.blocked2}: Credential stuffing – thử nhiều tài khoản.`,
      created_at: daysAgo(0, 4, 35),
    },
  ];

  await AdminActionLog.bulkCreate(logs);
  console.log(`  ✓ Đã thêm ${logs.length} log hành động admin.`);
}

// ─── Seed Config ──────────────────────────────────────────────────────────────

async function seedConfig() {
  console.log('\n⚙️ Seed Cấu hình hệ thống...');
  await configService.seedDefaults();
  console.log('  ✓ Đã khởi tạo cấu hình mặc định.');
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('═══════════════════════════════════════════════');
  console.log('  LoginGuard – Seed Dữ Liệu Mẫu');
  console.log('═══════════════════════════════════════════════');

  await ensureDB();
  await sequelize.authenticate();
  // Dùng sync() không alter để tránh thêm index trùng khi chạy lại nhiều lần
  await sequelize.sync();
  console.log('✓ Database đồng bộ.');

  const users = await seedUsers();
  await seedLoginLogs(users);
  await seedAlerts(users);
  await seedBlockedIPs(users);
  await seedAdminActionLogs(users);
  await seedConfig();

  console.log('\n═══════════════════════════════════════════════');
  console.log('✅ Seed hoàn tất!');
  console.log('');
  console.log('  Tài khoản đăng nhập:');
  console.log('  ┌─────────────────────┬─────────────┬──────────────────┐');
  console.log('  │ Username            │ Password    │ Vai trò / Trạng thái│');
  console.log('  ├─────────────────────┼─────────────┼──────────────────┤');
  console.log('  │ admin               │ Admin@123   │ Admin            │');
  console.log('  │ testuser            │ Test@123    │ User – bình thường│');
  console.log('  │ le_van_c            │ Test@123    │ User – bình thường│');
  console.log('  │ pham_thi_d          │ Test@123    │ User – bình thường│');
  console.log('  │ hoang_van_e         │ Test@123    │ User – 3 lần sai │');
  console.log('  │ nguyen_van_a        │ Test@123    │ User – khóa tạm  │');
  console.log('  │ tran_thi_b          │ Test@123    │ User – khóa vĩnh │');
  console.log('  └─────────────────────┴─────────────┴──────────────────┘');
  console.log('');
  console.log('  IP bị chặn: 10.20.30.40 (vĩnh viễn), 192.168.100.50 (48h)');
  console.log('═══════════════════════════════════════════════\n');

  await sequelize.close();
}

main().catch(err => {
  console.error('\n❌ Seed thất bại:', err.message);
  console.error(err);
  process.exit(1);
});
