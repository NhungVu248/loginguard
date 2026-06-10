-- Tạo database
CREATE DATABASE IF NOT EXISTS loginguard CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE loginguard;

-- Bảng người dùng
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  is_locked BOOLEAN DEFAULT FALSE,
  lock_type ENUM('temporary', 'permanent') NULL,
  failed_attempts INT DEFAULT 0,
  locked_until DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Bảng lịch sử đăng nhập (UC10)
CREATE TABLE IF NOT EXISTS login_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  username_attempted VARCHAR(50) NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  status ENUM('success', 'failed', 'blocked_ip', 'account_locked', 'otp_required') NOT NULL,
  risk_score INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);
