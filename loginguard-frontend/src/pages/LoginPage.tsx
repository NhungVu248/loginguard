import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../services/authService';
import './LoginPage.css';

type UIStatus = 'idle' | 'loading' | 'error' | 'locked';

export default function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [uiStatus, setUIStatus] = useState<UIStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setUIStatus('loading');
    setErrorMessage('');

    try {
      const result = await login(username, password);

      if (result.status === 'SUCCESS') {
        localStorage.setItem('token', result.token!);
        navigate(result.user?.role === 'admin' ? '/admin' : '/dashboard');
      } else if (result.status === 'OTP_REQUIRED') {
        // UC02 – chuyển sang trang xác minh OTP
        navigate('/otp', { state: { username } });
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string } } };
      const msg = axiosErr.response?.data?.message || 'Đã xảy ra lỗi. Vui lòng thử lại.';
      const httpStatus = axiosErr.response?.status;

      setUIStatus(httpStatus === 403 ? 'locked' : 'error');
      setErrorMessage(msg);
    }
  }

  const isFormDisabled = uiStatus === 'loading';

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">🛡️</div>
          <h1>LoginGuard</h1>
          <p>Đăng nhập an toàn vào hệ thống</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form" noValidate>
          <div className="form-group">
            <label htmlFor="username">Tên đăng nhập</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Nhập tên đăng nhập"
              autoComplete="username"
              disabled={isFormDisabled}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Mật khẩu</label>
            <div className="password-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
                disabled={isFormDisabled}
                required
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                tabIndex={-1}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {(uiStatus === 'error' || uiStatus === 'locked') && (
            <div className={`alert ${uiStatus === 'locked' ? 'alert-warning' : 'alert-error'}`}>
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            className="btn-login"
            disabled={isFormDisabled || !username.trim() || !password.trim()}
          >
            {uiStatus === 'loading' ? 'Đang xử lý...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  );
}
