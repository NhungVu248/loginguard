import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export interface LoginResponse {
  status: 'SUCCESS' | 'OTP_REQUIRED';
  message: string;
  token?: string;
  user?: { id: number; username: string; email: string };
  riskLevel?: string;
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  const res = await axios.post<LoginResponse>(`${API_BASE}/auth/login`, { username, password });
  return res.data;
}
