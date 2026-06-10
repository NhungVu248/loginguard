import { useState, useEffect, useRef, KeyboardEvent, ClipboardEvent } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { sendOTP, verifyOTP } from '../services/otpService';
import './OTPPage.css';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60; // giây chờ trước khi cho phép gửi lại

export default function OTPPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const username = (location.state as { username?: string })?.username ?? '';

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [countdown, setCountdown] = useState(0);       // đếm ngược hiệu lực OTP
  const [resendCooldown, setResendCooldown] = useState(0); // chờ trước khi gửi lại
  const [remainingResend, setRemainingResend] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorType, setErrorType] = useState<'error' | 'warning'>('error');
  const [killed, setKilled] = useState(false); // tiến trình bị hủy (E2)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Redirect nếu không có username (truy cập trực tiếp)
  useEffect(() => {
    if (!username) navigate('/login', { replace: true });
  }, [username, navigate]);

  // Gửi OTP lần đầu khi mount
  useEffect(() => {
    if (username) requestOTP();
  }, []);

  // Đồng hồ đếm ngược hiệu lực OTP
  useEffect(() => {
    if (countdown <= 0) return;
    const id = setInterval(() => setCountdown(v => v - 1), 1000);
    return () => clearInterval(id);
  }, [countdown]);

  // Đồng hồ cooldown gửi lại
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => setResendCooldown(v => v - 1), 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  async function requestOTP() {
    setIsSending(true);
    setErrorMessage('');
    try {
      const res = await sendOTP(username);
      setCountdown(res.expiresIn);
      setRemainingResend(res.remainingResend);
      setResendCooldown(RESEND_COOLDOWN);
      setDigits(Array(OTP_LENGTH).fill(''));
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string; code?: string } } };
      const msg = axiosErr.response?.data?.message || 'Không thể gửi OTP. Vui lòng thử lại.';
      setErrorMessage(msg);
      setErrorType('error');
    } finally {
      setIsSending(false);
    }
  }

  function handleDigitChange(index: number, value: string) {
    const char = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[index] = char;
    setDigits(next);
    if (char && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill('');
    pasted.split('').forEach((c, i) => { next[i] = c; });
    setDigits(next);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  }

  async function handleSubmit() {
    const otp = digits.join('');
    if (otp.length < OTP_LENGTH) return;
    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = await verifyOTP(username, otp);
      localStorage.setItem('token', result.token);
      navigate(result.user?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string; code?: string } } };
      const data = axiosErr.response?.data;
      const code = data?.code;
      const msg = data?.message || 'Xác minh thất bại.';

      if (code === 'OTP_MAX_ATTEMPTS') {
        setKilled(true);
        setErrorType('warning');
      } else if (code === 'OTP_EXPIRED') {
        setErrorType('warning');
      } else {
        setErrorType('error');
      }
      setErrorMessage(msg);
      setDigits(Array(OTP_LENGTH).fill(''));
      if (code !== 'OTP_MAX_ATTEMPTS') {
        setTimeout(() => inputRefs.current[0]?.focus(), 50);
      }
    } finally {
      setIsLoading(false);
    }
  }

  const otpFilled = digits.every(d => d !== '');
  const isExpired = countdown === 0;
  const canResend = resendCooldown === 0 && remainingResend > 0 && !killed;

  function formatTime(sec: number) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  return (
    <div className="otp-container">
      <div className="otp-card">
        <div className="otp-header">
          <div className="otp-logo">📧</div>
          <h1>Xác minh OTP</h1>
          <p>
            Mã xác minh đã được gửi đến email của tài khoản<br />
            <strong>{username}</strong>
          </p>
        </div>

        <div className="otp-inputs">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={el => { inputRefs.current[i] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={d}
              className={`otp-digit${d ? ' filled' : ''}`}
              disabled={isLoading || isSending || killed}
              onChange={e => handleDigitChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              onPaste={i === 0 ? handlePaste : undefined}
              autoComplete="one-time-code"
            />
          ))}
        </div>

        {/* Đồng hồ đếm ngược */}
        {!killed && (
          <p className={`otp-timer${countdown <= 30 && countdown > 0 ? ' expiring' : ''}`}>
            {isExpired
              ? 'OTP đã hết hạn — vui lòng gửi lại mã mới.'
              : `Mã hết hạn sau ${formatTime(countdown)}`}
          </p>
        )}

        {/* Thông báo lỗi */}
        {errorMessage && (
          <div className={`alert alert-${errorType}`}>{errorMessage}</div>
        )}

        {/* Nút xác minh */}
        {!killed && (
          <button
            className="btn-verify"
            disabled={!otpFilled || isLoading || isSending || isExpired}
            onClick={handleSubmit}
          >
            {isLoading ? 'Đang xác minh...' : 'Xác minh'}
          </button>
        )}

        <div className="otp-footer">
          <button className="btn-back" onClick={() => navigate('/login')}>
            ← Quay lại đăng nhập
          </button>

          {!killed && (
            <button
              className="btn-resend"
              disabled={!canResend || isSending}
              onClick={requestOTP}
            >
              {isSending
                ? 'Đang gửi...'
                : resendCooldown > 0
                  ? `Gửi lại (${resendCooldown}s)`
                  : remainingResend > 0
                    ? `Gửi lại (còn ${remainingResend} lần)`
                    : 'Hết lượt gửi lại'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
