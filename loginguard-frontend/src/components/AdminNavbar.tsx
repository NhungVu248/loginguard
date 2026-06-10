import { useNavigate, useLocation } from 'react-router-dom';
import './AdminNavbar.css';

function getAdminName(): string {
  try {
    const token = localStorage.getItem('token');
    if (!token) return '';
    return JSON.parse(atob(token.split('.')[1])).username || '';
  } catch { return ''; }
}

const LINKS = [
  { path: '/admin',         label: '📊 Tổng quan' },
  { path: '/admin/logs',    label: '📋 Log đăng nhập' },
  { path: '/admin/alerts',  label: '🔔 Cảnh báo' },
  { path: '/admin/users',   label: '👥 Người dùng' },
  { path: '/admin/ips',     label: '🛡️ Chặn IP' },
  { path: '/admin/config',  label: '⚙️ Cấu hình' },
];

export default function AdminNavbar() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const adminName = getAdminName();

  function logout() { localStorage.removeItem('token'); navigate('/login', { replace: true }); }

  return (
    <nav className="admin-navbar">
      <div className="admin-brand">🛡️ <span>LoginGuard Admin</span></div>

      <div className="admin-links">
        {LINKS.map(l => (
          <button key={l.path}
            className={`admin-nav-link${location.pathname === l.path ? ' active' : ''}`}
            onClick={() => navigate(l.path)}>
            {l.label}
          </button>
        ))}
      </div>

      <div className="admin-user">
        <span>👤 {adminName}</span>
        <button className="admin-logout" onClick={logout}>Đăng xuất</button>
      </div>
    </nav>
  );
}
