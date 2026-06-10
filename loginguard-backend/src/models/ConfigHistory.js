const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// UC09 BR2 – Lịch sử thay đổi cấu hình
const ConfigHistory = sequelize.define('ConfigHistory', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  config_key: { type: DataTypes.STRING(100), allowNull: false },
  old_value: { type: DataTypes.STRING(255), allowNull: true },
  new_value: { type: DataTypes.STRING(255), allowNull: false },
  changed_by_id: { type: DataTypes.INTEGER, allowNull: true },
  changed_by_username: { type: DataTypes.STRING(50), allowNull: true },
}, {
  tableName: 'config_history',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

module.exports = ConfigHistory;
