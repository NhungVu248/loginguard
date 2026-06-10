import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export interface SendOTPResponse {
  message: string;
  expiresIn: number;
  remainingResend: number;
}

export interface VerifyOTPResponse {
  status: 'SUCCESS';
  message: string;
  token: string;
  user: { id: number; username: string; email: string; role: string };
}

export async function sendOTP(username: string): Promise<SendOTPResponse> {
  const res = await axios.post<SendOTPResponse>(`${API_BASE}/auth/otp/send`, { username });
  return res.data;
}

export async function verifyOTP(username: string, otp: string): Promise<VerifyOTPResponse> {
  const res = await axios.post<VerifyOTPResponse>(`${API_BASE}/auth/otp/verify`, { username, otp });
  return res.data;
}
