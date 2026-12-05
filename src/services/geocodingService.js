import { GREATER_MUMBAI_BOUNDS, isGreaterMumbaiLocation } from '../../shared/greaterMumbaiServiceArea.js';

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
const GEOCODE_TIMEOUT_MS = 10000;

export const ADDRESS_NOT_FOUND_MESSAGE = 'We could not find this address. Add a nearby landmark, area or station and try again.';
export const ADDRESS_OUTSIDE_MUMBAI_MESSAGE = 'This address is outside Greater Mumbai. Please refine it to a Greater Mumbai address.';

function withCity(text) {
  return /mumbai|bombay/i.test(text) ? text : `${text}, Mumbai, Maharashtra, India`;
}

const LANDMARK_WORDS = /\b(near|nr\.?|opp\.?|opposite|behind|beside|next to|in front of|off)\b/gi;

/** Full address first, then simplified forms (landmark words removed, each comma part) so free-form text still resolves. */
export function buildQueries(address) {
  const trimmed = address.trim().replace(/\s+/g, ' ');
  const cleaned = trimmed.replace(LANDMARK_WORDS, ' ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '');
  const parts = cleaned.split(',').map((part) => part.trim()).filter((part) => part.length >= 3 && !/^(mumbai|bombay|maharashtra|india)$/i.test(part));
  return [...new Set([trimmed, cleaned, ...parts].filter(Boolean).map(withCity))];
}

async function searchNominatim(query, { fetchImpl, signal, timeoutMs }) {
  const { west, north, east, south } = GREATER_MUMBAI_BOUNDS;
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '5',
    countrycodes: 'in',
    viewbox: `${west},${north},${east},${south}`,
    bounded: '1',
    'accept-language': 'en',
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abort, { once: true });

  try {
    const response = await fetchImpl(`${NOMINATIM_SEARCH_URL}?${params}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Address lookup returned HTTP ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error?.name === 'AbortError') throw new Error('Address lookup timed out. Please try again.');
    throw new Error(error?.message || 'Address lookup failed. Please try again.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }

}

/**
 * Resolves a plain-text address to Greater Mumbai coordinates with OpenStreetMap Nominatim.
 * Never returns null/0,0: it throws when nothing usable inside Greater Mumbai is found.
 */
export async function geocodeGreaterMumbaiAddress(address, { fetchImpl = globalThis.fetch, signal, timeoutMs = GEOCODE_TIMEOUT_MS } = {}) {
  if (!address || !address.trim()) throw new Error(ADDRESS_NOT_FOUND_MESSAGE);
  let results = [];
  for (const query of buildQueries(address)) {
    results = await searchNominatim(query, { fetchImpl, signal, timeoutMs });
    if (Array.isArray(results) && results.length) break;
  }

  const candidates = (Array.isArray(results) ? results : [])
    .map((item) => ({ latitude: Number(item.lat), longitude: Number(item.lon), displayName: item.display_name || '' }))
    .filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude)
      && !(item.latitude === 0 && item.longitude === 0));
  if (!candidates.length) throw new Error(ADDRESS_NOT_FOUND_MESSAGE);
  const match = candidates.find(isGreaterMumbaiLocation);
  if (!match) throw new Error(ADDRESS_OUTSIDE_MUMBAI_MESSAGE);
  return match;
}
