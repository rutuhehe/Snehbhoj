import { Link, NavLink, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Icon from '../common/Icon';
import Logo from './Logo';
import { useLanguage } from '../../context/LanguageContext';
import { ABOUT_ITEM, HOME_ITEM, ORDER_ITEM, ORDER_MENU_ITEMS } from '../../utils/navigation';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({ open, onClose }) {
  const { t } = useLanguage();
  const { roles } = useAuth();
  const menuItems = roles.includes('ADMIN') ? ORDER_MENU_ITEMS : [ORDER_ITEM];
  const { pathname } = useLocation();
  const orderRouteActive = menuItems.some((item) => item.to === pathname);
  const [ordersOpen, setOrdersOpen] = useState(orderRouteActive);

  useEffect(() => {
    setOrdersOpen(orderRouteActive);
  }, [orderRouteActive]);

  return (
    <>
      <div className={`sidebar-overlay ${open ? 'is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label={t('nav.label')}>
        <div className="sidebar__brand">
          <Logo />
          <div>
            <strong>Dabbawala</strong>
            <span>{t('brand.tagline')}</span>
          </div>
        </div>

        <nav className="sidebar__nav">
          <NavLink
            to={HOME_ITEM.to}
            end
            className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
            onClick={onClose}
          >
            <Icon name={HOME_ITEM.icon} size={19} />
            {t(HOME_ITEM.label)}
          </NavLink>
          <div className="sidebar__orders">
            <NavLink
              to={ORDER_ITEM.to}
              className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
              onClick={onClose}
            >
              <Icon name={ORDER_ITEM.icon} size={19} />
              {t(ORDER_ITEM.label)}
            </NavLink>
            <button
              type="button"
              className="sidebar__orders-toggle"
              aria-expanded={ordersOpen}
              aria-controls="mobile-orders-submenu"
              aria-label={t('nav.open_orders')}
              onClick={() => setOrdersOpen((isOpen) => !isOpen)}
            >
              <Icon name="chevronDown" size={16} />
            </button>
          </div>
          {ordersOpen && (
            <div id="mobile-orders-submenu" className="sidebar__submenu">
              {menuItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link sidebar__submenu-link ${isActive ? 'is-active' : ''}`}
                  onClick={onClose}
                >
                  {t(item.label)}
                </NavLink>
              ))}
            </div>
          )}
          <Link className="nav-link" to={ABOUT_ITEM.to} onClick={onClose}>
            <Icon name={ABOUT_ITEM.icon} size={19} />
            {t(ABOUT_ITEM.label)}
          </Link>
        </nav>

        <div className="sidebar__footer">
          <p className="sidebar__tagline">{t('brand.footer')}</p>
          <p className="sidebar__note">{t('brand.note')}</p>
        </div>
      </aside>
    </>
  );
}
