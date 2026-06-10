import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { changePassword } from '../services/userService';
import './ChangePasswordPage.css';

interface Rule { id: string; label: string; test: (p: string) => boolean; }

const RULES: Rule[] = [
  { id: 'length',  label: 'Ít nhất 8 ký tự',                   test: p => p.length >= 8 },
  { id: 'upper',   label: 'Có ít nhất 1 chữ hoa (A–Z)',        test: p => /[A-Z]/.test(p) },
  { id: 'lower',   label: 'Có ít nhất 1 chữ thường (a–z)',     test: p => /[a-z]/.test(p) },
  { id: 'digit',   label: 'Có ít nhất 1 chữ số (0–9)',         test: p => /[0-9]/.test(p) },
  { id: 'special', label: 'Có ít nhất 1 ký tự đặc biệt (!@#…)', test: p => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(p) },
];

function strengthLevel(password: string) {
  const passed = RULES.filter(r => r.test(password)).length;
  if (passed <= 2) return { level: 'Yếu',   cls: 'strength-weak',   width: '33%' };
  if (passed <= 4) return { level: 'Trung bình', cls: 'strength-medium', width: '66%' };
  return              { level: 'Mạnh',  cls: 'strength-strong', width: '100%' };
}

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const [currentPwd, setCurrentPwd]   = useState('');
  const [newPwd,      setNewPwd]      = useState('');
  const [confirmPwd,  setConfirmPwd]  = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew,     setShowNew]     = useState(false);
  const [isLoading,   setIsLoading]   = useState(false);
  const [error,       setError]       = useState('');
  const [success,     setSuccess]     = useState('');

  const strength = strengthLevel(newPwd);
  const allRulesPassed = RULES.every(r => r.test(newPwd));
  const passwordsMatch = newPwd === confirmPwd && confirmPwd !== '';
  const canSubmit = currentPwd && allRulesPassed && passwordsMatch && !isLoading;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await changePassword(currentPwd, newPwd);
      setSuccess(res.message);
      // BR3: Token cũ bị vô hiệu – đăng xuất sau 2 giây
      setTimeout(() => {
        localStorage.removeItem('token');
        navigate('/login', { replace: true });
      }, 2000);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setError(axiosErr.response?.data?.message || 'Đã xảy ra lỗi. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="cpw-page">
      <Navbar />

      <main className="cpw-main">
        <div className="cpw-card">
          <h1 className="cpw-title">🔑 Đổi mật khẩu</h1>
          <p className="cpw-subtitle">Cập nhật mật khẩu để bảo vệ tài khoản của bạn.</p>

          <form onSubmit={handleSubmit} className="cpw-form" noValidate>
            {/* Mật khẩu hiện tại */}
            <div className="form-group">
              <label>Mật khẩu hiện tại</label>
              <div className="pwd-wrapper">
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPwd}
                  onChange={e => setCurrentPwd(e.target.value)}
                  placeholder="Nhập mật khẩu hiện tại"
                  disabled={isLoading || !!success}
                  autoComplete="current-password"
                />
                <button type="button" className="toggle-pwd" tabIndex={-1}
                  onClick={() => setShowCurrent(v => !v)}>
                  {showCurrent ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {/* Mật khẩu mới */}
            <div className="form-group">
              <label>Mật khẩu mới</label>
              <div className="pwd-wrapper">
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPwd}
                  onChange={e => setNewPwd(e.target.value)}
                  placeholder="Nhập mật khẩu mới"
                  disabled={isLoading || !!success}
                  autoComplete="new-password"
                />
                <button type="button" className="toggle-pwd" tabIndex={-1}
                  onClick={() => setShowNew(v => !v)}>
                  {showNew ? '🙈' : '👁️'}
                </button>
              </div>

              {/* Thanh độ mạnh */}
              {newPwd && (
                <div className="strength-section">
                  <div className="strength-bar-bg">
                    <div className={`strength-bar ${strength.cls}`}
                      style={{ width: strength.width }} />
                  </div>
                  <span className={`strength-label ${strength.cls}`}>{strength.level}</span>
                </div>
              )}

              {/* Checklist yêu cầu */}
              {newPwd && (
                <ul className="rules-list">
                  {RULES.map(rule => (
                    <li key={rule.id} className={rule.test(newPwd) ? 'rule-pass' : 'rule-fail'}>
                      {rule.test(newPwd) ? '✓' : '✗'} {rule.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Xác nhận mật khẩu mới */}
            <div className="form-group">
              <label>Xác nhận mật khẩu mới</label>
              <input
                type="password"
                value={confirmPwd}
                onChange={e => setConfirmPwd(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                disabled={isLoading || !!success}
                autoComplete="new-password"
                className={confirmPwd ? (passwordsMatch ? 'input-ok' : 'input-err') : ''}
              />
              {confirmPwd && !passwordsMatch && (
                <p className="field-error">Mật khẩu xác nhận không khớp.</p>
              )}
            </div>

            {error   && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success} Đang chuyển về đăng nhập...</div>}

            <button type="submit" className="btn-submit" disabled={!canSubmit}>
              {isLoading ? 'Đang xử lý...' : 'Đổi mật khẩu'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
