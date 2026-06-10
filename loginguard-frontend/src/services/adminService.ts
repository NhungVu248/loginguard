import api from './api';

export interface AdminStats {
  totalUsers: number; activeUsers: number; lockedUsers: number;
  loginsToday: number; failedToday: number; newAlerts: number;
}

export interface SystemLog {
  id: number; username_attempted: string; ip_address: string | null;
  user_agent: string | null; status: string; risk_score: number; created_at: string;
}

export interface AlertItem {
  id: number; user_id: number | null; username: string; alert_type: string;
  severity: 'low' | 'medium' | 'high'; ip_address: string | null; user_agent: string | null;
  status: 'new' | 'reviewing' | 'closed'; admin_note: string | null; created_at: string;
}

export interface AdminUser {
  id: number; username: string; email: string; role: string;
  is_locked: boolean; lock_type: string | null; failed_attempts: number;
  locked_until: string | null; created_at: string;
}

interface PageResult<T> { data: T[]; pagination: { total: number; page: number; totalPages: number } }

export const adminService = {
  getStats: () => api.get<AdminStats>('/admin/stats').then(r => r.data),

  getLogs: (params = {}) =>
    api.get('/admin/logs', { params }).then(r => ({
      data: r.data.logs as SystemLog[],
      pagination: r.data.pagination,
    } as PageResult<SystemLog>)),

  exportLogs: async (params = {}) => {
    const res = await api.get('/admin/logs/export', { params, responseType: 'blob' });
    const url  = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `login_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  },

  getAlerts: (params = {}) =>
    api.get('/admin/alerts', { params }).then(r => ({
      data: r.data.alerts as AlertItem[],
      pagination: r.data.pagination,
    } as PageResult<AlertItem>)),

  updateAlert: (id: number, status: string, admin_note?: string) =>
    api.patch(`/admin/alerts/${id}`, { status, admin_note }).then(r => r.data),

  getUsers: (params = {}) =>
    api.get('/admin/users', { params }).then(r => ({
      data: r.data.users as AdminUser[],
      pagination: r.data.pagination,
    } as PageResult<AdminUser>)),

  lockUser: (id: number, body: { lock_type: string; duration_minutes?: number; reason: string }) =>
    api.post(`/admin/users/${id}/lock`, body).then(r => r.data),

  unlockUser: (id: number, reason: string) =>
    api.post(`/admin/users/${id}/unlock`, { reason }).then(r => r.data),
};
