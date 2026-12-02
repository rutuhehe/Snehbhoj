import { Navigate, Outlet } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../../context/AuthContext';

/**
 * `allowedRoles` uses the normalized string roles exposed by AuthContext.
 * The backend-specific user shape must be mapped to that model in authService.
 */
export default function RoleBasedRoute({
  allowedRoles = [],
  children,
  unauthorizedTo = '/',
  unauthorizedFallback = null,
  ...protectedRouteProps
}) {
  return (
    <ProtectedRoute {...protectedRouteProps}>
      <RoleGate allowedRoles={allowedRoles} unauthorizedTo={unauthorizedTo} unauthorizedFallback={unauthorizedFallback}>
        {children ?? <Outlet />}
      </RoleGate>
    </ProtectedRoute>
  );
}

function RoleGate({ allowedRoles, children, unauthorizedTo, unauthorizedFallback }) {
  const { roles } = useAuth();
  const permitted = allowedRoles.some((role) => roles.includes(role));
  if (!permitted) {
    return unauthorizedFallback ?? <Navigate to={unauthorizedTo} replace />;
  }
  return children;
}
