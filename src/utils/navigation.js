export const HOME_ITEM = { to: '/', label: 'nav.dashboard', icon: 'dashboard' };

// Standalone account routes; these do not appear in the application sidebar.
export const AUTH_ROUTES = Object.freeze({
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
});

export const ORDER_ITEM = { to: '/tiffin-orders', label: 'nav.orders', icon: 'tiffin' };
export const RUN_HISTORY_ITEM = { to: '/run-history', label: 'nav.history', icon: 'history' };
export const MAP_ITEM = { to: '/maps', label: 'nav.map', icon: 'map' };

export const ORDER_SUBITEMS = [
  MAP_ITEM,
  { to: '/route-results', label: 'nav.routes', icon: 'route' },
];

export const ORDER_MENU_ITEMS = [ORDER_ITEM, ...ORDER_SUBITEMS];

export const ABOUT_ITEM = { to: '/about-us', label: 'nav.about', icon: 'info' };

export function getRoleOrderMenuItems(roles = []) {
  if (roles.includes('ADMIN')) return ORDER_MENU_ITEMS;
  return roles.includes('COLLECTOR')
    ? [ORDER_ITEM, MAP_ITEM, RUN_HISTORY_ITEM]
    : [ORDER_ITEM, MAP_ITEM];
}
