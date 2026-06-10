const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const LoginLog = sequelize.define('LoginLog', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: true },
  username_attempted: { type: DataTypes.STRING(50), allowNull: false },
  ip_address: { type: DataTypes.STRING(45), allowNull: true },
  user_agent: { type: DataTypes.TEXT, allowNull: true },
  status: {
    type: DataTypes.ENUM(
      'success',
      'failed',
      'blocked_ip',
      'account_locked',
      'otp_required',
      'password_changed'   // UC04 – UC10
    ),
    allowNull: false,
  },
  risk_score: { type: DataTypes.INTEGER, defaultValue: 0 },
}, {
  tableName: 'login_logs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

module.exports = LoginLog;
