import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminNavbar from '../components/AdminNavbar';
import { adminService, type AdminStats } from '../services/adminService';
import './AdminDashboardPage.css';

interface StatCard { label: string; value: number; accent: string; path?: string; alert?: boolean }

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats]     = useState<AdminStats | null>(null);
  const [isLoading, setLoading] = useState(true);

  useEffect(() => { adminService.getStats().then(setStats).finally(() => setLoading(false)); }, []);

  const cards: StatCard[] = stats ? [
    { label: 'Tổng người dùng',  value: stats.totalUsers,   accent: '#0f3460' },
    { label: 'Đang hoạt động',   value: stats.activeUsers,  accent: '#16a34a' },
    { label: 'Đang bị khóa',     value: stats.lockedUsers,  accent: '#dc2626', path: '/admin/users' },
    { label: 'Đăng nhập hôm nay', value: stats.loginsToday, accent: '#0891b2', path: '/admin/logs' },
    { label: 'Thất bại hôm nay', value: stats.failedToday,  accent: '#f59e0b', path: '/admin/logs' },
    { label: 'Cảnh báo mới',     value: stats.newAlerts,    accent: '#7c3aed', path: '/admin/alerts', alert: stats.newAlerts > 0 },
    { label: 'IP đang bị chặn', value: stats.activeBlocks ?? 0, accent: '#ef4444', path: '/admin/ips' },
  ] : [];

  return (
    <div className="admin-page">
      <AdminNavbar />
      <main className="admin-main">
        <h1 className="admin-title">📊 Bảng điều khiển</h1>
        {isLoading ? (
          <p className="admin-loading">Đang tải...</p>
        ) : (
          <div className="stat-grid">
            {cards.map(c => (
              <div key={c.label}
                className={`stat-card${c.path ? ' clickable' : ''}${c.alert ? ' pulsing' : ''}`}
                style={{ '--accent': c.accent } as React.CSSProperties}
                onClick={() => c.path && navigate(c.path)}>
                <div className="stat-value">{c.value}</div>
                <div className="stat-label">{c.label}</div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
