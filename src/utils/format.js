export function formatMinutes(minutes, locale) {
  if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes))) return '—';
  const value = Math.round(Number(minutes));
  if (locale === 'hi') {
    const number = new Intl.NumberFormat('hi-IN');
    if (Math.abs(value) < 60) return `${number.format(value)} मिनट`;
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    return `${sign}${number.format(Math.floor(abs / 60))} घंटे ${number.format(abs % 60)} मिनट`;
  }
  if (Math.abs(value) < 60) return `${value} min`;
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  return `${sign}${Math.floor(abs / 60)}h ${abs % 60}m`;
}

export function formatDateTime(iso, locale) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleString(locale === 'hi' ? 'hi-IN' : undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const tiffinLabel = (id) => `T${id}`;
export const collectorLabel = (id) => `C${id}`;
