import { useState, useEffect } from 'react';
import AdminNavbar from '../components/AdminNavbar';
import { adminService } from '../services/adminService';
import type { ConfigItem, ConfigHistoryItem } from '../services/adminService';
import './AdminConfigPage.css';

const CONFIG_LABELS: Record<string, string> = {
  MAX_LOGIN_ATTEMPTS:          'Số lần đăng nhập sai tối đa',
  LOCK_DURATION_MINUTES:       'Thời gian khóa tạm thời (phút)',
  RISK_SCORE_MEDIUM_THRESHOLD: 'Ngưỡng rủi ro TRUNG BÌNH (yêu cầu OTP)',
  RISK_SCORE_HIGH_THRESHOLD:   'Ngưỡng rủi ro CAO',
  OTP_EXPIRES_SECONDS:         'Hiệu lực OTP (giây)',
  OTP_MAX_ATTEMPTS:            'Số lần nhập sai OTP tối đa',
  OTP_MAX_RESEND:              'Số lần gửi lại OTP tối đa / giờ',
  // UC13 / UC12
  DEVICE_KNOWN_DAYS:           'Số ngày nhớ thiết bị/IP đã đăng nhập',
  IP_BRUTE_FORCE_WINDOW_MIN:   'Cửa sổ phát hiện brute-force IP (phút)',
  IP_BRUTE_FORCE_MULTIPLIER:   'Hệ số ngưỡng brute-force IP',
};

const GROUP_LABELS: Record<string, string> = {
  login:  '🔐 Kiểm soát đăng nhập',
  risk:   '⚠️ Ngưỡng điểm rủi ro',
  otp:    '📱 Cài đặt OTP',
  detect: '🔍 Phát hiện bất thường (UC12/UC13)',
};

const GROUP_KEYS: Record<string, string[]> = {
  login:  ['MAX_LOGIN_ATTEMPTS', 'LOCK_DURATION_MINUTES'],
  risk:   ['RISK_SCORE_MEDIUM_THRESHOLD', 'RISK_SCORE_HIGH_THRESHOLD'],
  otp:    ['OTP_EXPIRES_SECONDS', 'OTP_MAX_ATTEMPTS', 'OTP_MAX_RESEND'],
  detect: ['DEVICE_KNOWN_DAYS', 'IP_BRUTE_FORCE_WINDOW_MIN', 'IP_BRUTE_FORCE_MULTIPLIER'],
};

export default function AdminConfigPage() {
  const [configs, setConfigs]     = useState<ConfigItem[]>([]);
  const [history, setHistory]     = useState<ConfigHistoryItem[]>([]);
  const [values, setValues]       = useState<Record<string, string>>({});
  const [loading, setLoading]     = useState(false);
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  async function loadConfig() {
    setLoading(true);
    try {
      const data = await adminService.getConfig();
      setConfigs(data);
      const v: Record<string, string> = {};
      data.forEach(c => { v[c.config_key] = c.config_value; });
      setValues(v);
    } catch { setError('Không tải được cấu hình.'); }
    finally { setLoading(false); }
  }

  async function loadHistory() {
    const data = await adminService.getConfigHistory();
    setHistory(data);
  }

  useEffect(() => { loadConfig(); }, []);

  function handleChange(key: string, val: string) {
    setValues(prev => ({ ...prev, [key]: val }));
    setError(''); setSuccess('');
  }

  async function handleSave() {
    const updates = Object.entries(values).map(([key, value]) => ({ key, value }));
    setSaving(true); setError(''); setSuccess('');
    try {
      const res = await adminService.updateConfig(updates);
      setSuccess(res.message);
      loadConfig();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Lỗi lưu cấu hình.');
    }
    finally { setSaving(false); }
  }

  async function handleReset() {
    try {
      const res = await adminService.resetConfig();
      setSuccess(res.message);
      setResetConfirm(false);
      loadConfig();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Lỗi khôi phục mặc định.');
    }
  }

  function getConfig(key: string): ConfigItem | undefined {
    return configs.find(c => c.config_key === key);
  }

  function fmtDate(d: string | null) {
    if (!d) return '—';
    return new Date(d).toLocaleString('vi-VN');
  }

  const configKeyMap: Record<string, string> = {
    MAX_LOGIN_ATTEMPTS: 'Số lần đăng nhập sai tối đa',
    LOCK_DURATION_MINUTES: 'Thời gian khóa (phút)',
    RISK_SCORE_MEDIUM_THRESHOLD: 'Ngưỡng rủi ro trung bình',
    RISK_SCORE_HIGH_THRESHOLD: 'Ngưỡng rủi ro cao',
    OTP_EXPIRES_SECONDS: 'Hiệu lực OTP (giây)',
    OTP_MAX_ATTEMPTS: 'Số lần nhập sai OTP',
    OTP_MAX_RESEND: 'Số lần gửi lại OTP',
    ALL: 'TẤT CẢ',
  };

  return (
    <div className="admin-page">
      <AdminNavbar />
      <div className="admin-container">
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">⚙️ Cấu hình luật phát hiện bất thường</h1>
            <p className="admin-page-subtitle">Điều chỉnh các ngưỡng và tham số bảo mật — áp dụng ngay cho các đăng nhập tiếp theo</p>
          </div>
        </div>

        {error   && <div className="alert-error"   onClick={() => setError('')}>{error}</div>}
        {success && <div className="alert-success" onClick={() => setSuccess('')}>{success}</div>}

        {loading ? (
          <div className="config-loading">Đang tải cấu hình…</div>
        ) : (
          <>
            {/* Groups */}
            {Object.entries(GROUP_KEYS).map(([group, keys]) => (
              <div key={group} className="config-group">
                <h2 className="config-group-title">{GROUP_LABELS[group]}</h2>
                {keys.map(key => {
                  const meta = getConfig(key);
                  return (
                    <div key={key} className="config-row">
                      <div className="config-label-wrap">
                        <label className="config-label" htmlFor={key}>{CONFIG_LABELS[key]}</label>
                        {meta?.description && <p className="config-desc">{meta.description}</p>}
                        {meta && (
                          <span className="config-range">Hợp lệ: {meta.min_value} – {meta.max_value}</span>
                        )}
                      </div>
                      <div className="config-input-wrap">
                        <input
                          id={key}
                          type="number"
                          min={meta?.min_value ?? undefined}
                          max={meta?.max_value ?? undefined}
                          value={values[key] ?? ''}
                          onChange={e => handleChange(key, e.target.value)}
                          className="config-input"
                        />
                        {meta?.updated_by_username && (
                          <p className="config-meta">
                            Sửa bởi {meta.updated_by_username} lúc {fmtDate(meta.updated_at)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Action bar */}
            <div className="config-actions">
              <button className="btn-secondary" onClick={() => setResetConfirm(true)}>
                ↩ Khôi phục mặc định
              </button>
              <button className="btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Đang lưu…' : '💾 Lưu cấu hình'}
              </button>
            </div>

            {/* History toggle */}
            <div className="config-history-toggle">
              <button
                className="btn-outline"
                onClick={() => { setShowHistory(v => !v); if (!showHistory) loadHistory(); }}
              >
                {showHistory ? '▲ Ẩn lịch sử' : '▼ Xem lịch sử thay đổi'}
              </button>
            </div>

            {showHistory && (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Tham số</th>
                      <th>Giá trị cũ</th>
                      <th>Giá trị mới</th>
                      <th>Người thay đổi</th>
                      <th>Thời điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.length === 0 ? (
                      <tr><td colSpan={5} className="td-center td-empty">Chưa có lịch sử thay đổi.</td></tr>
                    ) : history.map(h => (
                      <tr key={h.id}>
                        <td>{configKeyMap[h.config_key] || h.config_key}</td>
                        <td className="td-old">{h.old_value ?? '—'}</td>
                        <td className="td-new">{h.new_value}</td>
                        <td>{h.changed_by_username || '—'}</td>
                        <td>{fmtDate(h.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* Confirm reset modal */}
      {resetConfirm && (
        <div className="modal-overlay" onClick={() => setResetConfirm(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <h2>↩ Khôi phục mặc định</h2>
            <p>Toàn bộ cấu hình sẽ được đặt về giá trị ban đầu của hệ thống. Thao tác này không thể hoàn tác.</p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setResetConfirm(false)}>Hủy</button>
              <button className="btn-danger" onClick={handleReset}>Xác nhận khôi phục</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
