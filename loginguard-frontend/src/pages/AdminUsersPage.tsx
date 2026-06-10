import { useState, useEffect, FormEvent } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import { adminService, type AdminUser } from '../services/adminService';
import './AdminUsersPage.css';

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

type ModalMode = 'lock' | 'unlock';
interface ModalState { user: AdminUser; mode: ModalMode }

export default function AdminUsersPage() {
  const [users,   setUsers]   = useState<AdminUser[]>([]);
  const [pag,     setPag]     = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [page,    setPage]    = useState(1);

  const [fSearch,  setFSearch]  = useState('');
  const [fLocked,  setFLocked]  = useState('');

  // Lock/Unlock modal
  const [modal,     setModal]     = useState<ModalState | null>(null);
  const [lockType,  setLockType]  = useState<'temporary' | 'permanent'>('temporary');
  const [lockMins,  setLockMins]  = useState('30');
  const [reason,    setReason]    = useState('');
  const [saving,    setSaving]    = useState(false);
  const [modalErr,  setModalErr]  = useState('');

  useEffect(() => { fetchUsers(); }, [page]);

  async function fetchUsers(overridePage?: number) {
    setLoading(true); setError('');
    try {
      const result = await adminService.getUsers({
        page: overridePage ?? page, limit: 20,
        search: fSearch || undefined,
        is_locked: fLocked || undefined,
      });
      setUsers(result.data); setPag(result.pagination);
    } catch { setError('Không thể tải danh sách người dùng.'); }
    finally  { setLoading(false); }
  }

  function handleFilter(e: FormEvent) { e.preventDefault(); setPage(1); fetchUsers(1); }
  function openModal(user: AdminUser, mode: ModalMode) {
    setModal({ user, mode }); setReason(''); setModalErr(''); setLockType('temporary'); setLockMins('30');
  }

  async function handleAction() {
    if (!modal) return;
    if (!reason.trim()) { setModalErr('Vui lòng nhập lý do.'); return; }
    setSaving(true); setModalErr('');
    try {
      if (modal.mode === 'lock') {
        await adminService.lockUser(modal.user.id, { lock_type: lockType, duration_minutes: parseInt(lockMins), reason });
      } else {
        await adminService.unlockUser(modal.user.id, reason);
      }
      setModal(null);
      fetchUsers();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setModalErr(e.response?.data?.message || 'Thao tác thất bại.');
    } finally { setSaving(false); }
  }

  return (
    <div className="admin-page">
      <AdminNavbar />
      <main className="admin-main">
        <h1 className="admin-title">👥 Quản lý người dùng</h1>

        <form className="filter-bar" onSubmit={handleFilter}>
          <input className="f-input" placeholder="Tìm username / email..." value={fSearch} onChange={e => setFSearch(e.target.value)} />
          <select className="f-select" value={fLocked} onChange={e => setFLocked(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="false">Đang hoạt động</option>
            <option value="true">Đang bị khóa</option>
          </select>
          <button type="submit" className="btn-filter">Tìm</button>
          <button type="button" className="btn-reset" onClick={() => { setFSearch(''); setFLocked(''); setPage(1); setTimeout(() => fetchUsers(1), 0); }}>Đặt lại</button>
        </form>

        {loading ? <div className="state-box">Đang tải...</div>
        : error   ? <div className="state-box err">{error}</div>
        : users.length === 0 ? <div className="state-box">Không tìm thấy người dùng.</div>
        : <>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr>
                <th>Tên đăng nhập</th><th>Email</th><th>Vai trò</th>
                <th>Trạng thái</th><th>Sai mật khẩu</th><th>Ngày tạo</th><th>Thao tác</th>
              </tr></thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td className="c-bold">{u.username}</td>
                    <td>{u.email}</td>
                    <td><span className={`role-badge ${u.role === 'admin' ? 'r-admin' : 'r-user'}`}>{u.role === 'admin' ? 'Admin' : 'User'}</span></td>
                    <td>
                      {u.is_locked
                        ? <span className={`lock-badge ${u.lock_type === 'permanent' ? 'l-perm' : 'l-temp'}`}>
                            {u.lock_type === 'permanent' ? '🔒 Vĩnh viễn' : '⏳ Tạm thời'}
                          </span>
                        : <span className="lock-badge l-ok">✓ Hoạt động</span>}
                    </td>
                    <td className={u.failed_attempts >= 3 ? 'c-warn' : ''}>{u.failed_attempts}</td>
                    <td>{fmtDate(u.created_at)}</td>
                    <td className="action-cell">
                      {u.is_locked
                        ? <button className="btn-unlock" onClick={() => openModal(u, 'unlock')}>Mở khóa</button>
                        : <button className="btn-lock"   onClick={() => openModal(u, 'lock')}>Khóa</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pag">
            <span>Tổng {pag.total} người dùng — Trang {pag.page}/{pag.totalPages}</span>
            <div className="pag-btns">
              <button disabled={pag.page <= 1} onClick={() => setPage(p => p - 1)}>‹ Trước</button>
              <button disabled={pag.page >= pag.totalPages} onClick={() => setPage(p => p + 1)}>Sau ›</button>
            </div>
          </div>
        </>}
      </main>

      {/* Modal khóa / mở khóa */}
      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>{modal.mode === 'lock' ? '🔒 Khóa tài khoản' : '🔓 Mở khóa tài khoản'}</h2>
            <p className="modal-info">Tài khoản: <strong>{modal.user.username}</strong></p>

            {modal.mode === 'lock' && (
              <>
                <label className="modal-label">Loại khóa</label>
                <div className="radio-group">
                  <label><input type="radio" value="temporary" checked={lockType === 'temporary'} onChange={() => setLockType('temporary')} /> Tạm thời</label>
                  <label><input type="radio" value="permanent" checked={lockType === 'permanent'} onChange={() => setLockType('permanent')} /> Vĩnh viễn</label>
                </div>

                {lockType === 'temporary' && (
                  <>
                    <label className="modal-label">Thời hạn khóa (phút)</label>
                    <input type="number" className="modal-input" min={1} value={lockMins}
                      onChange={e => setLockMins(e.target.value)} placeholder="Ví dụ: 30" />
                  </>
                )}
              </>
            )}

            <label className="modal-label">Lý do <span className="required">*</span></label>
            <textarea className="modal-textarea" rows={3} value={reason} onChange={e => setReason(e.target.value)}
              placeholder={modal.mode === 'lock' ? 'Nhập lý do khóa tài khoản...' : 'Nhập lý do mở khóa...'} />

            {modalErr && <p className="modal-err">{modalErr}</p>}

            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setModal(null)}>Hủy</button>
              <button
                className={modal.mode === 'lock' ? 'btn-confirm-lock' : 'btn-confirm-unlock'}
                onClick={handleAction} disabled={saving}>
                {saving ? 'Đang xử lý...' : modal.mode === 'lock' ? 'Xác nhận khóa' : 'Xác nhận mở khóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
