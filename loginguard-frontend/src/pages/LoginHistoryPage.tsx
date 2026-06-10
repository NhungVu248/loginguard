import { useState, useEffect, FormEvent } from 'react';
import Navbar from '../components/Navbar';
import { getLoginHistory, type LoginLogEntry, type LogStatus, type HistoryFilter } from '../services/userService';
import './LoginHistoryPage.css';

const STATUS_LABELS: Record<LogStatus, string> = {
  success:          'Thành công',
  failed:           'Thất bại',
  blocked_ip:       'IP bị chặn',
  account_locked:   'TK bị khóa',
  otp_required:     'Yêu cầu OTP',
  password_changed: 'Đổi mật khẩu',
};

const STATUS_CLASS: Record<LogStatus, string> = {
  success:          'badge-success',
  failed:           'badge-error',
  blocked_ip:       'badge-error',
  account_locked:   'badge-warning',
  otp_required:     'badge-info',
  password_changed: 'badge-purple',
};

function riskClass(score: number) {
  if (score >= 60) return 'risk-high';
  if (score >= 30) return 'risk-medium';
  return 'risk-low';
}

function parseUA(ua: string | null): string {
  if (!ua || ua === 'unknown') return 'Không xác định';
  if (/Edg\//.test(ua))     return 'Edge';
  if (/Chrome/.test(ua))    return 'Chrome';
  if (/Firefox/.test(ua))   return 'Firefox';
  if (/Safari/.test(ua))    return 'Safari';
  if (/Postman/.test(ua))   return 'Postman';
  return ua.substring(0, 28) + (ua.length > 28 ? '…' : '');
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

export default function LoginHistoryPage() {
  const [logs, setLogs]           = useState<LoginLogEntry[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError]         = useState('');

  const [filterStatus, setFilterStatus] = useState('');
  const [filterFrom,   setFilterFrom]   = useState('');
  const [filterTo,     setFilterTo]     = useState('');
  const [currentPage,  setCurrentPage]  = useState(1);

  useEffect(() => { fetchHistory(); }, [currentPage]);

  async function fetchHistory(overridePage?: number) {
    setIsLoading(true);
    setError('');
    const filter: HistoryFilter = {
      page: overridePage ?? currentPage,
      limit: 15,
      status:   filterStatus || undefined,
      from:     filterFrom   || undefined,
      to:       filterTo     || undefined,
    };
    try {
      const data = await getLoginHistory(filter);
      setLogs(data.logs);
      setPagination(data.pagination);
    } catch {
      setError('Không thể tải lịch sử. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  }

  function handleFilter(e: FormEvent) {
    e.preventDefault();
    setCurrentPage(1);
    fetchHistory(1);
  }

  function handleReset() {
    setFilterStatus('');
    setFilterFrom('');
    setFilterTo('');
    setCurrentPage(1);
    setTimeout(() => fetchHistory(1), 0);
  }

  return (
    <div className="history-page">
      <Navbar />

      <main className="history-main">
        <h1 className="history-title">Lịch sử đăng nhập</h1>

        {/* Filter bar */}
        <form className="filter-bar" onSubmit={handleFilter}>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="filter-select"
          >
            <option value="">Tất cả trạng thái</option>
            {(Object.keys(STATUS_LABELS) as LogStatus[]).map(s => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>

          <input
            type="date"
            value={filterFrom}
            onChange={e => setFilterFrom(e.target.value)}
            className="filter-date"
            title="Từ ngày"
          />
          <span className="filter-sep">→</span>
          <input
            type="date"
            value={filterTo}
            onChange={e => setFilterTo(e.target.value)}
            className="filter-date"
            title="Đến ngày"
          />

          <button type="submit" className="btn-filter">Lọc</button>
          <button type="button" className="btn-reset" onClick={handleReset}>Đặt lại</button>
        </form>

        {/* Table */}
        {isLoading ? (
          <div className="history-state">Đang tải...</div>
        ) : error ? (
          <div className="history-state error">{error}</div>
        ) : logs.length === 0 ? (
          <div className="history-state">Chưa có lịch sử đăng nhập.</div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Thời gian</th>
                    <th>Địa chỉ IP</th>
                    <th>Thiết bị</th>
                    <th>Trạng thái</th>
                    <th>Rủi ro</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, idx) => (
                    <tr key={log.id}>
                      <td className="col-num">
                        {(pagination.page - 1) * 15 + idx + 1}
                      </td>
                      <td className="col-date">{formatDate(log.created_at)}</td>
                      <td className="col-ip">{log.ip_address || '—'}</td>
                      <td className="col-ua">{parseUA(log.user_agent)}</td>
                      <td>
                        <span className={`badge ${STATUS_CLASS[log.status]}`}>
                          {STATUS_LABELS[log.status]}
                        </span>
                      </td>
                      <td>
                        <span className={`risk-badge ${riskClass(log.risk_score)}`}>
                          {log.risk_score}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="pagination">
              <span className="page-info">
                Tổng {pagination.total} bản ghi — Trang {pagination.page}/{pagination.totalPages}
              </span>
              <div className="page-btns">
                <button
                  disabled={pagination.page <= 1}
                  onClick={() => { setCurrentPage(p => p - 1); }}
                >
                  ‹ Trước
                </button>
                <button
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => { setCurrentPage(p => p + 1); }}
                >
                  Sau ›
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
