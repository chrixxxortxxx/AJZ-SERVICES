import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { PageLoader } from '../common/States';

/**
 * Route guard. Front-end only: the database (RLS) is what actually protects the data.
 * roles: allowed profile roles; omit to allow any signed-in user.
 */
export default function ProtectedRoute({ roles }) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading || (user && !profile)) return <PageLoader label="Checking your account…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(profile.role)) {
    return <Navigate to={['admin', 'staff', 'installer'].includes(profile.role) ? '/admin' : '/account'} replace />;
  }
  return <Outlet />;
}
