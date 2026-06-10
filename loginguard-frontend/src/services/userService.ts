import api from './api';

export type LogStatus =
  | 'success' | 'failed' | 'blocked_ip'
  | 'account_locked' | 'otp_required' | 'password_changed';

export interface LoginLogEntry {
  id: number;
  ip_address: string | null;
  user_agent: string | null;
  status: LogStatus;
  risk_score: number;
  created_at: string;
}

export interface LoginHistoryResponse {
  logs: LoginLogEntry[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface HistoryFilter {
  page?: number;
  limit?: number;
  status?: string;
  from?: string;
  to?: string;
}

export async function getLoginHistory(filter: HistoryFilter = {}): Promise<LoginHistoryResponse> {
  const params = Object.fromEntries(
    Object.entries(filter).filter(([, v]) => v !== '' && v !== undefined)
  );
  const res = await api.get<LoginHistoryResponse>('/user/login-history', { params });
  return res.data;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
  const res = await api.put<{ message: string }>('/user/change-password', { currentPassword, newPassword });
  return res.data;
}
