export function getHomeRole(roles = []) {
  if (roles.includes('ADMIN')) return 'ADMIN';
  if (roles.includes('COLLECTOR')) return 'COLLECTOR';
  if (roles.includes('CUSTOMER')) return 'CUSTOMER';
  return null;
}
