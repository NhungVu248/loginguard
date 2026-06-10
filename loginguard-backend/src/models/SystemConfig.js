const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// UC09 – Tham số cấu hình hệ thống lưu trong DB
const SystemConfig = sequelize.define('SystemConfig', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  config_key: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  config_value: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  data_type: { type: DataTypes.ENUM('number', 'string'), defaultValue: 'number' },
  min_value: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
  max_value: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
  updated_by_id: { type: DataTypes.INTEGER, allowNull: true },
  updated_by_username: { type: DataTypes.STRING(50), allowNull: true },
}, {
  tableName: 'system_configs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = SystemConfig;
