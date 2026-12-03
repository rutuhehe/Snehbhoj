import { USE_MOCK, request } from './api';
import { mockDb } from './mockDb';
import { getAccessToken } from './authService';
import { getRuns, getRunDetails } from './historyService';

export function normalizeResult(raw) {
  if (!raw) return null;
  const routes = (raw.routes ?? []).map((route) => ({
    ...route,
    tiffin_ids: route.tiffin_ids ?? [],
    tiffin_count: route.tiffin_count ?? (route.tiffin_ids ?? []).length,
    stops: [...(route.stops ?? [])]
      .map((stop) => ({ ...stop, tiffin_ids: stop.tiffin_ids ?? [] }))
      .sort((a, b) => a.stop_order - b.stop_order),
  }));
  const summary = { ...(raw.summary ?? {}) };
  delete summary.naive_time;
  delete summary.saved_min;
  delete summary.saved_percent;
  summary.optimized_time ??= routes.reduce((sum, route) => sum + (route.total_time ?? 0), 0);
  summary.collectors_used ??= routes.length;
  summary.tiffins_assigned ??= routes.reduce((sum, route) => sum + route.tiffin_count, 0);
  return { ...raw, routes, warnings: raw.warnings ?? [], summary };
}

export async function optimizeRoutes(assignments) {
  if (USE_MOCK) return normalizeResult(await mockDb.optimize());
  const token = await getAccessToken();
  if (!token) throw new Error('Sign in with an administrator account before optimising routes.');
  const raw = await request('/optimize', {
    method: 'POST',
    body: { assignments },
    headers: { Authorization: `Bearer ${token}` },
  });
  return normalizeResult(raw);
}

export async function getLatestResult({ collectorOnly = false } = {}) {
  if (USE_MOCK) return normalizeResult(await mockDb.runs.latest());
  const runs = await getRuns({ collectorOnly });
  if (!runs.length) return null;
  return normalizeResult(await getRunDetails(runs[0].id, { collectorOnly }));
}
