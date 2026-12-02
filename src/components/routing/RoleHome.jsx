import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AdminDashboard from '../../pages/AdminDashboard';
import Dashboard from '../../pages/Dashboard';
import TiffinOrders from '../../pages/TiffinOrders';
import { getHomeRole } from '../../utils/roleRouting';
import RoleBasedRoute from './RoleBasedRoute';

const HOME_PAGES = {
  ADMIN: AdminDashboard,
  CUSTOMER: Dashboard,
  // The existing orders page shows collectors their assigned orders/actions.
  COLLECTOR: TiffinOrders,
};

export default function RoleHome() {
  const { roles } = useAuth();
  const role = getHomeRole(roles);
  const HomePage = HOME_PAGES[role];

  if (!HomePage) return <Navigate to="/login" replace />;

  return (
    <RoleBasedRoute allowedRoles={[role]} unauthorizedTo="/login">
      <HomePage />
    </RoleBasedRoute>
  );
}
