import { useState, useEffect, FormEvent } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import { adminService, type AlertItem } from '../services/adminService';
import './AdminAlertsPage.css';

const TYPE_LABELS: Record<string, string> = {
  brute_force: 'Brute Force', high_risk_login: 'Rủi ro cao',
  ip_blocked: 'IP bị chặn', account_locked: 'Khóa tài khoản',
};
const SEV_CLASS: Record<string, string> = { low: 's-low', medium: 's-med', high: 's-high' };
const SEV_LABELS: Record<string, string> = { low: 'Thấp', medium: 'Trung bình', high: 'Cao' };
const STATUS_LABELS: Record<string, string> = { new: 'Mới', reviewing: 'Đang xử lý', closed: 'Đã đóng' };
const STATUS_CLASS: Record<string, string>  = { new: 'st-new', reviewing: 'st-rev', closed: 'st-closed' };

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function AdminAlertsPage() {
  const [alerts, setAlerts]   = useState<AlertItem[]>([]);
  const [pag,    setPag]      = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [page, setPage]       = useState(1);

  const [fStatus,   setFStatus]   = useState('');
  const [fSeverity, setFSeverity] = useState('');

  // Modal trạng thái
  const [editing, setEditing]     = useState<AlertItem | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [noteText,  setNoteText]  = useState('');
  const [saving,    setSaving]    = useState(false);

  useEffect(() => { fetchAlerts(); }, [page]);

  async function fetchAlerts(overridePage?: number) {
    setLoading(true); setError('');
    try {
      const result = await adminService.getAlerts({
        page: overridePage ?? page, limit: 20,
        status: fStatus || undefined, severity: fSeverity || undefined,
      });
      setAlerts(result.data); setPag(result.pagination);
    } catch { setError('Không thể tải cảnh báo.'); }
    finally  { setLoading(false); }
  }

  function handleFilter(e: FormEvent) { e.preventDefault(); setPage(1); fetchAlerts(1); }

  function openEdit(a: AlertItem) { setEditing(a); setNewStatus(a.status); setNoteText(a.admin_note || ''); }

  async function handleSave() {
    if (!editing) return;
    setSaving(true);
    try {
      await adminService.updateAlert(editing.id, newStatus, noteText);
      setEditing(null);
      fetchAlerts();
    } catch { alert('Cập nhật thất bại.'); }
    finally { setSaving(false); }
  }

  return (
    <div className="admin-page">
      <AdminNavbar />
      <main className="admin-main">
        <h1 className="admin-title">🔔 Cảnh báo bất thường</h1>

        <form className="filter-bar" onSubmit={handleFilter}>
          <select className="f-select" value={fStatus} onChange={e => setFStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className="f-select" value={fSeverity} onChange={e => setFSeverity(e.target.value)}>
            <option value="">Tất cả mức độ</option>
            <option value="high">Cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">Thấp</option>
          </select>
          <button type="submit" className="btn-filter">Lọc</button>
          <button type="button" className="btn-reset" onClick={() => { setFStatus(''); setFSeverity(''); setPage(1); setTimeout(() => fetchAlerts(1), 0); }}>Đặt lại</button>
        </form>

        {loading ? <div className="state-box">Đang tải...</div>
        : error   ? <div className="state-box err">{error}</div>
        : alerts.length === 0 ? <div className="state-box">Không có cảnh báo.</div>
        : <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr>
                <th>Mức độ</th><th>Loại</th><th>Tài khoản</th>
                <th>IP</th><th>Trạng thái</th><th>Thời gian</th><th>Thao tác</th>
              </tr></thead>
              <tbody>
                {alerts.map(a => (
                  <tr key={a.id} className={a.status === 'new' ? 'row-new' : ''}>
                    <td><span className={`sev ${SEV_CLASS[a.severity]}`}>{SEV_LABELS[a.severity]}</span></td>
                    <td>{TYPE_LABELS[a.alert_type] || a.alert_type}</td>
                    <td className="c-bold">{a.username}</td>
                    <td className="c-mono">{a.ip_address || '—'}</td>
                    <td><span className={`st-badge ${STATUS_CLASS[a.status]}`}>{STATUS_LABELS[a.status]}</span></td>
                    <td className="c-date">{fmtDate(a.created_at)}</td>
                    <td>
                      <button className="btn-edit" onClick={() => openEdit(a)}>Xử lý</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pag">
            <span>Tổng {pag.total} cảnh báo — Trang {pag.page}/{pag.totalPages}</span>
            <div className="pag-btns">
              <button disabled={pag.page <= 1} onClick={() => setPage(p => p - 1)}>‹ Trước</button>
              <button disabled={pag.page >= pag.totalPages} onClick={() => setPage(p => p + 1)}>Sau ›</button>
            </div>
          </div>
        </>}
      </main>

      {/* Modal cập nhật trạng thái cảnh báo */}
      {editing && (
        <div className="modal-overlay" onClick={() => setEditing(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Xử lý cảnh báo</h2>
            <p className="modal-info">
              <strong>{TYPE_LABELS[editing.alert_type]}</strong> — {editing.username} — {editing.ip_address}
            </p>
            <label className="modal-label">Trạng thái</label>
            <select className="modal-select" value={newStatus} onChange={e => setNewStatus(e.target.value)}>
              <option value="new">Mới</option>
              <option value="reviewing">Đang xử lý</option>
              <option value="closed">Đã đóng</option>
            </select>
            <label className="modal-label">Ghi chú của Admin</label>
            <textarea className="modal-textarea" rows={3} value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Nhập ghi chú..." />
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setEditing(null)}>Hủy</button>
              <button className="btn-save" onClick={handleSave} disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
