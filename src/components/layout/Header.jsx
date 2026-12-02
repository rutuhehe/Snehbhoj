import Icon from '../common/Icon';
import Logo from './Logo';
import useTheme from '../../hooks/useTheme';
import { NavLink } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { ABOUT_ITEM, HOME_ITEM, ORDER_ITEM, ORDER_MENU_ITEMS } from '../../utils/navigation';
import { useAuth } from '../../context/AuthContext';

export default function Header({ onMenuClick }) {
  const { theme, preference, setPreference } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { roles, logout } = useAuth();
  const menuItems = roles.includes('ADMIN') ? ORDER_MENU_ITEMS : [ORDER_ITEM];
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  useEffect(() => {
    if (!themeMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setThemeMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [themeMenuOpen]);

  return (
    <header className="topbar">
      <button type="button" className="icon-btn topbar__menu" onClick={onMenuClick} aria-label={t('nav.open')}>
        <Icon name="menu" size={22} />
      </button>
      <div className="topbar__brand">
        <Logo />
        <strong>Dabbawala</strong>
      </div>
      <nav className="topbar__nav" aria-label={t('nav.label')}>
        <NavLink
          to={HOME_ITEM.to}
          end
          className={({ isActive }) => `topbar__link${isActive ? ' is-active' : ''}`}
          onClick={() => setOrdersOpen(false)}
        >
          {t(HOME_ITEM.label)}
        </NavLink>
        <div className={`topbar__orders${ordersOpen ? ' is-open' : ''}`}>
          <NavLink
            to={ORDER_ITEM.to}
            className={({ isActive }) => `topbar__link topbar__orders-link${isActive ? ' is-active' : ''}`}
            onClick={() => setOrdersOpen(false)}
          >
            {t(ORDER_ITEM.label)}
          </NavLink>
          <button
            type="button"
            className="topbar__link topbar__orders-trigger"
            aria-haspopup="true"
            aria-expanded={ordersOpen}
            aria-controls="orders-dropdown"
            aria-label={t('nav.open_orders')}
            onClick={() => setOrdersOpen((open) => !open)}
          >
            <Icon name="chevronDown" size={15} />
          </button>
          <div id="orders-dropdown" className="topbar__dropdown">
            {menuItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `topbar__dropdown-link${isActive ? ' is-active' : ''}`}
                onClick={() => setOrdersOpen(false)}
              >
                {t(item.label)}
              </NavLink>
            ))}
          </div>
        </div>
        <NavLink
          to={ABOUT_ITEM.to}
          className="topbar__link"
          onClick={() => setOrdersOpen(false)}
        >
          {t(ABOUT_ITEM.label)}
        </NavLink>
      </nav>
      <div className="topbar__spacer" />
      <div className="language-switch" role="group" aria-label={t('language.label')}>
        <button type="button" lang="hi" aria-pressed={language === 'hi'} onClick={() => setLanguage('hi')}>हिन्दी</button>
        <span aria-hidden="true">|</span>
        <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
      </div>
      <div className="theme-control">
        <button
          type="button"
          className="icon-btn theme-toggle"
          onClick={() => setThemeMenuOpen((open) => !open)}
          aria-label={t('theme.choose')}
          aria-haspopup="menu"
          aria-expanded={themeMenuOpen}
          title={t('theme.choose')}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </button>
        {themeMenuOpen && (
          <div className="theme-menu" role="menu" aria-label={t('theme.title')}>
            <strong>{t('theme.title')}</strong>
            {['system', 'light', 'dark'].map((mode) => (
              <button
                type="button"
                role="menuitemradio"
                aria-checked={preference === mode}
                className={preference === mode ? 'is-selected' : ''}
                key={mode}
                onClick={() => {
                  setPreference(mode);
                  setThemeMenuOpen(false);
                }}
              >
                {t(`theme.option.${mode}`)}
                {mode === 'system' && <small>{t('theme.system_hint')}</small>}
              </button>
            ))}
          </div>
        )}
      </div>
      <button type="button" className="icon-btn" aria-label={t('auth.sign_out')} title={t('auth.sign_out')} onClick={() => logout().catch(() => {})}>
        <Icon name="logout" size={18} />
      </button>
    </header>
  );
}
