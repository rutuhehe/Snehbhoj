export const HOME_ITEM = { to: '/', label: 'nav.dashboard', icon: 'dashboard' };

// Standalone account routes; these do not appear in the application sidebar.
export const AUTH_ROUTES = Object.freeze({
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
});

export const ORDER_ITEM = { to: '/tiffin-orders', label: 'nav.orders', icon: 'tiffin' };

export const ORDER_SUBITEMS = [
  { to: '/maps', label: 'nav.map', icon: 'map' },
  { to: '/route-results', label: 'nav.routes', icon: 'route' },
];

export const ORDER_MENU_ITEMS = [ORDER_ITEM, ...ORDER_SUBITEMS];

export const ABOUT_ITEM = { to: '/about-us', label: 'nav.about', icon: 'info' };
