const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// UC06 / UC14 – bảng cảnh báo bất thường
const Alert = sequelize.define('Alert', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: true },
  username: { type: DataTypes.STRING(50), allowNull: false },
  alert_type: {
    // UC14 – thêm new_device_login (UC13) và ip_brute_force (UC12 BR2)
    type: DataTypes.ENUM('brute_force', 'high_risk_login', 'ip_blocked', 'account_locked', 'new_device_login', 'ip_brute_force'),
    allowNull: false,
  },
  severity: {
    type: DataTypes.ENUM('low', 'medium', 'high'),
    allowNull: false,
    defaultValue: 'medium',
  },
  ip_address: { type: DataTypes.STRING(45), allowNull: true },
  user_agent: { type: DataTypes.TEXT, allowNull: true },
  status: {
    type: DataTypes.ENUM('new', 'reviewing', 'closed'),
    allowNull: false,
    defaultValue: 'new',
  },
  admin_note: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'alerts',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Alert;
