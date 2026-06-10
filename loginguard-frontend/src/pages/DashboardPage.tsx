import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import './DashboardPage.css';

const CARDS = [
  {
    icon: '📋',
    title: 'Lịch sử đăng nhập',
    description: 'Xem lại các lần đăng nhập gần đây để kiểm tra bảo mật tài khoản.',
    path: '/history',
    accent: '#0f3460',
  },
  {
    icon: '🔑',
    title: 'Đổi mật khẩu',
    description: 'Cập nhật mật khẩu để bảo vệ tài khoản khi phát hiện dấu hiệu bất thường.',
    path: '/change-password',
    accent: '#533483',
  },
];

export default function DashboardPage() {
  const navigate = useNavigate();

  return (
    <div className="dashboard-page">
      <Navbar />
      <main className="dashboard-main">
        <h1 className="dashboard-title">🛡️ Tổng quan</h1>
        <p className="dashboard-subtitle">Chào mừng trở lại. Chọn chức năng bên dưới để quản lý tài khoản.</p>

        <div className="dashboard-cards">
          {CARDS.map(card => (
            <button
              key={card.path}
              className="dash-card"
              onClick={() => navigate(card.path)}
              style={{ '--accent': card.accent } as React.CSSProperties}
            >
              <div className="dash-card-icon">{card.icon}</div>
              <div className="dash-card-body">
                <h2>{card.title}</h2>
                <p>{card.description}</p>
              </div>
              <span className="dash-card-arrow">›</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
