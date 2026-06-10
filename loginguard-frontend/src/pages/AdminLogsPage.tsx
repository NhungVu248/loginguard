import { useState, useEffect, FormEvent } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import { adminService, type SystemLog } from '../services/adminService';
import './AdminLogsPage.css';

const STATUS_LABELS: Record<string, string> = {
  success: 'Thành công', failed: 'Thất bại', blocked_ip: 'IP bị chặn',
  account_locked: 'TK bị khóa', otp_required: 'Yêu cầu OTP', password_changed: 'Đổi mật khẩu',
};
const STATUS_CLASS: Record<string, string> = {
  success: 'b-success', failed: 'b-error', blocked_ip: 'b-error',
  account_locked: 'b-warn', otp_required: 'b-info', password_changed: 'b-purple',
};

function parseUA(ua: string | null) {
  if (!ua || ua === 'unknown') return '—';
  if (/Edg\//.test(ua))   return 'Edge';
  if (/Chrome/.test(ua))  return 'Chrome';
  if (/Firefox/.test(ua)) return 'Firefox';
  if (/Safari/.test(ua))  return 'Safari';
  if (/Postman/.test(ua)) return 'Postman';
  return ua.substring(0, 26) + '…';
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function AdminLogsPage() {
  const [logs, setLogs]       = useState<SystemLog[]>([]);
  const [pag,  setPag]        = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [page, setPage]       = useState(1);

  const [fUsername, setFUsername] = useState('');
  const [fStatus,   setFStatus]   = useState('');
  const [fIP,       setFIP]       = useState('');
  const [fFrom,     setFFrom]     = useState('');
  const [fTo,       setFTo]       = useState('');
  const [fMinRisk,  setFMinRisk]  = useState('');

  useEffect(() => { fetchLogs(); }, [page]);

  async function fetchLogs(overridePage?: number) {
    setLoading(true); setError('');
    try {
      const result = await adminService.getLogs({
        page: overridePage ?? page, limit: 20,
        username: fUsername || undefined, status: fStatus || undefined,
        ip: fIP || undefined, from: fFrom || undefined, to: fTo || undefined,
        min_risk: fMinRisk || undefined,
      });
      setLogs(result.data);
      setPag(result.pagination);
    } catch { setError('Không thể tải log. Vui lòng thử lại.'); }
    finally { setLoading(false); }
  }

  function handleFilter(e: FormEvent) { e.preventDefault(); setPage(1); fetchLogs(1); }
  function handleReset() {
    setFUsername(''); setFStatus(''); setFIP(''); setFFrom(''); setFTo(''); setFMinRisk('');
    setPage(1); setTimeout(() => fetchLogs(1), 0);
  }

  async function handleExport() {
    try {
      await adminService.exportLogs({ username: fUsername || undefined, status: fStatus || undefined, ip: fIP || undefined, from: fFrom || undefined, to: fTo || undefined, min_risk: fMinRisk || undefined });
    } catch { alert('Xuất CSV thất bại.'); }
  }

  return (
    <div className="admin-page">
      <AdminNavbar />
      <main className="admin-main">
        <div className="page-head">
          <h1 className="admin-title">📋 Log đăng nhập toàn hệ thống</h1>
          <button className="btn-export" onClick={handleExport}>⬇ Xuất CSV</button>
        </div>

        <form className="filter-bar" onSubmit={handleFilter}>
          <input className="f-input" placeholder="Tên đăng nhập..." value={fUsername} onChange={e => setFUsername(e.target.value)} />
          <input className="f-input" placeholder="Địa chỉ IP..." value={fIP} onChange={e => setFIP(e.target.value)} />
          <select className="f-select" value={fStatus} onChange={e => setFStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input type="number" className="f-input f-short" placeholder="Rủi ro ≥" min={0} max={100} value={fMinRisk} onChange={e => setFMinRisk(e.target.value)} />
          <input type="date" className="f-date" value={fFrom} onChange={e => setFFrom(e.target.value)} />
          <span className="f-sep">→</span>
          <input type="date" className="f-date" value={fTo} onChange={e => setFTo(e.target.value)} />
          <button type="submit" className="btn-filter">Lọc</button>
          <button type="button" className="btn-reset" onClick={handleReset}>Đặt lại</button>
        </form>

        {loading ? <div className="state-box">Đang tải...</div>
        : error   ? <div className="state-box err">{error}</div>
        : logs.length === 0 ? <div className="state-box">Không có bản ghi phù hợp.</div>
        : <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr>
                <th>#</th><th>Tên đăng nhập</th><th>Địa chỉ IP</th>
                <th>Thiết bị</th><th>Trạng thái</th><th>Rủi ro</th><th>Thời gian</th>
              </tr></thead>
              <tbody>
                {logs.map((l, i) => (
                  <tr key={l.id}>
                    <td className="c-num">{(pag.page - 1) * 20 + i + 1}</td>
                    <td className="c-bold">{l.username_attempted}</td>
                    <td className="c-mono">{l.ip_address || '—'}</td>
                    <td>{parseUA(l.user_agent)}</td>
                    <td><span className={`badge ${STATUS_CLASS[l.status] || ''}`}>{STATUS_LABELS[l.status] || l.status}</span></td>
                    <td><span className={`risk ${l.risk_score >= 60 ? 'r-high' : l.risk_score >= 30 ? 'r-med' : 'r-low'}`}>{l.risk_score}</span></td>
                    <td className="c-date">{fmtDate(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pag">
            <span>Tổng {pag.total} bản ghi — Trang {pag.page}/{pag.totalPages}</span>
            <div className="pag-btns">
              <button disabled={pag.page <= 1} onClick={() => setPage(p => p - 1)}>‹ Trước</button>
              <button disabled={pag.page >= pag.totalPages} onClick={() => setPage(p => p + 1)}>Sau ›</button>
            </div>
          </div>
        </>}
      </main>
    </div>
  );
}
