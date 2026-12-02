import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AUTH_ROUTES } from '../../utils/navigation';

export default function ProtectedRoute({ children, redirectTo = AUTH_ROUTES.login, loadingFallback }) {
  const { isAuthenticated, isLoading, error, refreshUser } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return loadingFallback ?? <div role="status" aria-live="polite">Checking your session…</div>;
  }

  if (error) {
    return (
      <div role="alert">
        <p>{error.message || 'Your session could not be checked.'}</p>
        <button type="button" onClick={() => { refreshUser().catch(() => {}); }}>Try again</button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  return children ?? <Outlet />;
}
