const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// UC08 – Danh sách IP bị chặn (lưu trong DB thay vì env)
const BlockedIP = sequelize.define('BlockedIP', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  ip_address: { type: DataTypes.STRING(45), allowNull: false },
  reason: { type: DataTypes.TEXT, allowNull: false },
  is_temporary: { type: DataTypes.BOOLEAN, defaultValue: false },
  expires_at: { type: DataTypes.DATE, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  created_by_id: { type: DataTypes.INTEGER, allowNull: true },
  created_by_username: { type: DataTypes.STRING(50), allowNull: true },
}, {
  tableName: 'blocked_ips',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = BlockedIP;
