import { useState, useEffect, useCallback } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import { adminService } from '../services/adminService';
import type { BlockedIPItem } from '../services/adminService';
import './AdminIPPage.css';

type ModalMode = 'add' | 'unblock' | null;

export default function AdminIPPage() {
  const [ips, setIPs]               = useState<BlockedIPItem[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading]       = useState(false);
  const [activeOnly, setActiveOnly] = useState(true);
  const [modal, setModal]           = useState<ModalMode>(null);
  const [selected, setSelected]     = useState<BlockedIPItem | null>(null);
  const [formError, setFormError]   = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form state
  const [ipAddr, setIpAddr]           = useState('');
  const [reason, setReason]           = useState('');
  const [isTemp, setIsTemp]           = useState(false);
  const [durationH, setDurationH]     = useState('24');
  const [prefillIP, setPrefillIP]     = useState('');

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await adminService.getBlockedIPs({ page, limit: 20, active_only: activeOnly });
      setIPs(res.data);
      setPagination(res.pagination);
    } catch { /* network error handled by interceptor */ }
    finally { setLoading(false); }
  }, [activeOnly]);

  useEffect(() => { load(1); }, [load]);

  // Hỗ trợ luồng 3a: chặn IP từ URL param
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('ip');
    if (p) { setPrefillIP(p); openAdd(p); }
  }, []);

  function openAdd(ip = '') {
    setIpAddr(ip); setReason(''); setIsTemp(false); setDurationH('24');
    setFormError(''); setModal('add');
  }

  function openUnblock(ip: BlockedIPItem) {
    setSelected(ip); setFormError(''); setModal('unblock');
  }

  async function handleAdd() {
    if (!ipAddr.trim()) { setFormError('Vui lòng nhập địa chỉ IP.'); return; }
    if (!reason.trim()) { setFormError('Vui lòng nhập lý do chặn.'); return; }
    setFormError('');
    try {
      const msg = await adminService.addBlockedIP({
        ip_address: ipAddr.trim(), reason: reason.trim(),
        is_temporary: isTemp, duration_hours: isTemp ? parseInt(durationH) || 24 : undefined,
      });
      setSuccessMsg(msg.message);
      setModal(null);
      load(1);
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Lỗi hệ thống.');
    }
  }

  async function handleUnblock() {
    if (!selected) return;
    try {
      const msg = await adminService.unblockIP(selected.id);
      setSuccessMsg(msg.message);
      setModal(null);
      load(pagination.page);
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Lỗi hệ thống.');
    }
  }

  function fmtDate(d: string | null) {
    if (!d) return '—';
    return new Date(d).toLocaleString('vi-VN');
  }

  return (
    <div className="admin-page">
      <AdminNavbar />
      <div className="admin-container">
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">🛡️ Quản lý IP bị chặn</h1>
            <p className="admin-page-subtitle">Thêm và gỡ chặn địa chỉ IP đáng ngờ</p>
          </div>
          <button className="btn-primary" onClick={() => openAdd()}>+ Thêm IP mới</button>
        </div>

        {successMsg && (
          <div className="alert-success" onClick={() => setSuccessMsg('')}>{successMsg}</div>
        )}

        {/* Filter */}
        <div className="ip-filter-bar">
          <label className="filter-toggle">
            <input type="checkbox" checked={activeOnly} onChange={e => setActiveOnly(e.target.checked)} />
            Chỉ hiển thị IP đang bị chặn
          </label>
          <span className="ip-total">Tổng: {pagination.total} bản ghi</span>
        </div>

        {/* Bảng */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Địa chỉ IP</th>
                <th>Lý do</th>
                <th>Loại</th>
                <th>Hết hạn</th>
                <th>Chặn bởi</th>
                <th>Thời điểm</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="td-center">Đang tải…</td></tr>
              ) : ips.length === 0 ? (
                <tr><td colSpan={8} className="td-center td-empty">Không có bản ghi IP nào.</td></tr>
              ) : ips.map(ip => (
                <tr key={ip.id}>
                  <td className="td-mono">{ip.ip_address}</td>
                  <td className="td-reason">{ip.reason}</td>
                  <td>
                    {ip.is_temporary
                      ? <span className="badge-temp">⏱ Tạm thời</span>
                      : <span className="badge-perm">🔒 Vĩnh viễn</span>}
                  </td>
                  <td>{fmtDate(ip.expires_at)}</td>
                  <td>{ip.created_by_username || '—'}</td>
                  <td>{fmtDate(ip.created_at)}</td>
                  <td>
                    {ip.is_active
                      ? <span className="status-active">Đang chặn</span>
                      : <span className="status-inactive">Đã gỡ</span>}
                  </td>
                  <td>
                    {ip.is_active && (
                      <button className="btn-danger-sm" onClick={() => openUnblock(ip)}>Gỡ chặn</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="pagination">
            <button disabled={pagination.page <= 1} onClick={() => load(pagination.page - 1)}>‹</button>
            <span>Trang {pagination.page} / {pagination.totalPages}</span>
            <button disabled={pagination.page >= pagination.totalPages} onClick={() => load(pagination.page + 1)}>›</button>
          </div>
        )}
      </div>

      {/* Modal thêm IP */}
      {modal === 'add' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <h2>🚫 Chặn IP mới</h2>
            {formError && <div className="form-error">{formError}</div>}

            <div className="form-group">
              <label>Địa chỉ IP <span className="required">*</span></label>
              <input
                type="text" placeholder="Ví dụ: 192.168.1.100"
                value={ipAddr} onChange={e => setIpAddr(e.target.value)}
                className="form-input"
              />
              <span className="form-hint">Hỗ trợ IPv4, IPv6 và CIDR (ví dụ: 10.0.0.0/8)</span>
            </div>

            <div className="form-group">
              <label>Lý do chặn <span className="required">*</span></label>
              <textarea
                placeholder="Mô tả lý do chặn IP này…"
                value={reason} onChange={e => setReason(e.target.value)}
                className="form-textarea" rows={3}
              />
            </div>

            <div className="form-group form-check">
              <label className="check-label">
                <input type="checkbox" checked={isTemp} onChange={e => setIsTemp(e.target.checked)} />
                Chặn tạm thời (tự gỡ sau thời hạn)
              </label>
            </div>

            {isTemp && (
              <div className="form-group">
                <label>Thời hạn chặn (giờ)</label>
                <input
                  type="number" min={1} max={8760} value={durationH}
                  onChange={e => setDurationH(e.target.value)}
                  className="form-input form-input-sm"
                />
              </div>
            )}

            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(null)}>Hủy</button>
              <button className="btn-danger" onClick={handleAdd}>Chặn IP</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal gỡ chặn */}
      {modal === 'unblock' && selected && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <h2>✅ Xác nhận gỡ chặn</h2>
            {formError && <div className="form-error">{formError}</div>}
            <p>Bạn có chắc muốn gỡ chặn IP <strong>{selected.ip_address}</strong>?</p>
            <p className="modal-sub">IP này sẽ được phép truy cập hệ thống trở lại.</p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(null)}>Hủy</button>
              <button className="btn-primary" onClick={handleUnblock}>Xác nhận gỡ chặn</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
