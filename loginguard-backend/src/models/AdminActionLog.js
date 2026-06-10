const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// UC07/UC08 BR1/BR2 – Ghi nhận hành động admin
const AdminActionLog = sequelize.define('AdminActionLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  admin_id: { type: DataTypes.INTEGER, allowNull: false },
  admin_username: { type: DataTypes.STRING(50), allowNull: false },
  // Dùng VARCHAR thay ENUM để dễ mở rộng
  action_type: { type: DataTypes.STRING(50), allowNull: false },
  target_user_id: { type: DataTypes.INTEGER, allowNull: true },
  target_username: { type: DataTypes.STRING(50), allowNull: true },
  reason: { type: DataTypes.TEXT, allowNull: false },
  lock_duration_minutes: { type: DataTypes.INTEGER, allowNull: true },
}, {
  tableName: 'admin_action_logs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

module.exports = AdminActionLog;
