import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import PrivateRoute from './components/PrivateRoute';
import AdminRoute   from './components/AdminRoute';

import LoginPage          from './pages/LoginPage';
import OTPPage            from './pages/OTPPage';
import DashboardPage      from './pages/DashboardPage';
import LoginHistoryPage   from './pages/LoginHistoryPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminLogsPage      from './pages/AdminLogsPage';
import AdminAlertsPage    from './pages/AdminAlertsPage';
import AdminUsersPage     from './pages/AdminUsersPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/otp"   element={<OTPPage />} />

        {/* User protected */}
        <Route path="/dashboard"       element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
        <Route path="/history"         element={<PrivateRoute><LoginHistoryPage /></PrivateRoute>} />
        <Route path="/change-password" element={<PrivateRoute><ChangePasswordPage /></PrivateRoute>} />

        {/* Admin protected */}
        <Route path="/admin"         element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
        <Route path="/admin/logs"    element={<AdminRoute><AdminLogsPage /></AdminRoute>} />
        <Route path="/admin/alerts"  element={<AdminRoute><AdminAlertsPage /></AdminRoute>} />
        <Route path="/admin/users"   element={<AdminRoute><AdminUsersPage /></AdminRoute>} />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
