const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// UC07 BR1 – ghi nhận mọi hành động khóa/mở khóa của Admin
const AdminActionLog = sequelize.define('AdminActionLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  admin_id: { type: DataTypes.INTEGER, allowNull: false },
  admin_username: { type: DataTypes.STRING(50), allowNull: false },
  action_type: {
    type: DataTypes.ENUM('lock_temporary', 'lock_permanent', 'unlock'),
    allowNull: false,
  },
  target_user_id: { type: DataTypes.INTEGER, allowNull: false },
  target_username: { type: DataTypes.STRING(50), allowNull: false },
  reason: { type: DataTypes.TEXT, allowNull: false },
  lock_duration_minutes: { type: DataTypes.INTEGER, allowNull: true },
}, {
  tableName: 'admin_action_logs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

module.exports = AdminActionLog;
