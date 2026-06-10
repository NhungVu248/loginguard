import { Navigate } from 'react-router-dom';

function getRoleFromToken(): string {
  try {
    const token = localStorage.getItem('token');
    if (!token) return '';
    return JSON.parse(atob(token.split('.')[1])).role || '';
  } catch { return ''; }
}

export default function AdminRoute({ children }: { children: React.ReactNode }) {
  const role = getRoleFromToken();
  if (!role) return <Navigate to="/login" replace />;
  if (role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
