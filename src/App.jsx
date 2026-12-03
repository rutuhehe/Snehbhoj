import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import AboutUs from './pages/AboutUs';
import Maps from './pages/Maps';
import MapSetup from './pages/MapSetup';
import TiffinOrders from './pages/TiffinOrders';
import Collectors from './pages/Collectors';
import RouteResults from './pages/RouteResults';
import RunHistory from './pages/RunHistory';
import AuthPage from './pages/AuthPage';
import ProtectedRoute from './components/routing/ProtectedRoute';
import RoleBasedRoute from './components/routing/RoleBasedRoute';
import RoleHome from './components/routing/RoleHome';

function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname, hash } = useLocation();

  useEffect(() => {
    setNavOpen(false);
    if (hash) {
      requestAnimationFrame(() => {
        document.getElementById(hash.slice(1))?.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
      });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return (
    <div className="app-shell">
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="app-shell__main">
        <Header onMenuClick={() => setNavOpen(true)} />
        <main className="content">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<AuthPage mode="login" />} />
      <Route path="register" element={<AuthPage mode="register" />} />
      <Route path="forgot-password" element={<AuthPage mode="forgot" />} />
      <Route path="reset-password" element={<AuthPage mode="reset" />} />
      <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
        <Route index element={<RoleHome />} />
        <Route path="about-us" element={<AboutUs />} />
        <Route path="maps" element={<Maps />} />
        <Route path="tiffin-orders" element={<TiffinOrders />} />
        <Route element={<RoleBasedRoute allowedRoles={['ADMIN']} />}>
          <Route path="map-setup" element={<MapSetup />} />
          <Route path="collectors" element={<Collectors />} />
          <Route path="route-results" element={<RouteResults />} />
        </Route>
        <Route element={<RoleBasedRoute allowedRoles={['ADMIN', 'COLLECTOR']} />}>
          <Route path="run-history" element={<RunHistory />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
