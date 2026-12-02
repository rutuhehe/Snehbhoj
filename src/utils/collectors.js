// One place that decides each collector's colour, so the table, route card,
// selector button and map line always match. Red and orange are left out on purpose:
// they already mean "blocked" and "warning".
const COLLECTOR_COLORS = [
  '#658466',
  '#af7890',
  '#817197',
  '#a78a50',
  '#477b70',
  '#9c6c5a',
  '#727e50',
  '#806151',
];

export function collectorColor(id) {
  const index = Math.abs(Number(id) - 1) % COLLECTOR_COLORS.length;
  return COLLECTOR_COLORS[index] ?? COLLECTOR_COLORS[0];
}

export function initials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return `${words[0][0]}${last}`.toUpperCase();
}
