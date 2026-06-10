import { useNavigate, useLocation } from 'react-router-dom';
import './Navbar.css';

function getUsernameFromToken(): string {
  try {
    const token = localStorage.getItem('token');
    if (!token) return '';
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.username || '';
  } catch {
    return '';
  }
}

const NAV_LINKS = [
  { path: '/dashboard',       label: 'Tổng quan' },
  { path: '/history',         label: 'Lịch sử đăng nhập' },
  { path: '/change-password', label: 'Đổi mật khẩu' },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const username = getUsernameFromToken();

  function handleLogout() {
    localStorage.removeItem('token');
    navigate('/login', { replace: true });
  }

  return (
    <nav className="navbar">
      <div className="navbar-brand" onClick={() => navigate('/dashboard')}>
        🛡️ <span>LoginGuard</span>
      </div>

      <div className="navbar-links">
        {NAV_LINKS.map(link => (
          <button
            key={link.path}
            className={`nav-link${location.pathname === link.path ? ' active' : ''}`}
            onClick={() => navigate(link.path)}
          >
            {link.label}
          </button>
        ))}
      </div>

      <div className="navbar-user">
        <span className="navbar-username">👤 {username}</span>
        <button className="btn-logout" onClick={handleLogout}>Đăng xuất</button>
      </div>
    </nav>
  );
}
