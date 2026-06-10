import api from './api';

export interface AdminStats {
  totalUsers: number; activeUsers: number; lockedUsers: number;
  loginsToday: number; failedToday: number; newAlerts: number; activeBlocks: number;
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

// UC08
export interface BlockedIPItem {
  id: number; ip_address: string; reason: string;
  is_temporary: boolean; expires_at: string | null; is_active: boolean;
  created_by_username: string | null; created_at: string;
}

// UC09
export interface ConfigItem {
  config_key: string; config_value: string; description: string;
  data_type: 'number' | 'string'; min_value: number | null; max_value: number | null;
  updated_by_username: string | null; updated_at: string | null;
}

export interface ConfigHistoryItem {
  id: number; config_key: string; old_value: string | null; new_value: string;
  changed_by_username: string | null; created_at: string;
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

  // UC08 – IP
  getBlockedIPs: (params = {}) =>
    api.get('/admin/ips', { params }).then(r => ({
      data: r.data.ips as BlockedIPItem[],
      pagination: r.data.pagination,
    } as PageResult<BlockedIPItem>)),

  addBlockedIP: (body: { ip_address: string; reason: string; is_temporary: boolean; duration_hours?: number }) =>
    api.post('/admin/ips', body).then(r => r.data),

  unblockIP: (id: number) =>
    api.delete(`/admin/ips/${id}`).then(r => r.data),

  // UC09 – Config
  getConfig: () =>
    api.get('/admin/config').then(r => r.data.configs as ConfigItem[]),

  updateConfig: (updates: { key: string; value: string | number }[]) =>
    api.put('/admin/config', { updates }).then(r => r.data),

  resetConfig: () =>
    api.post('/admin/config/reset').then(r => r.data),

  getConfigHistory: () =>
    api.get('/admin/config/history').then(r => r.data.history as ConfigHistoryItem[]),
};
