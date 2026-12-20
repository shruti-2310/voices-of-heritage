import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="container page"><p className="muted">Loading…</p></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container page">
        <div className="alert alert-error">This page is only for {roles.join(' / ')} accounts.</div>
      </div>
    );
  }
  return <Outlet />;
}
