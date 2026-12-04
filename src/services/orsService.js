import { isGreaterMumbaiLocation, pathStaysWithinGreaterMumbai } from '../../shared/greaterMumbaiServiceArea.js';

const ORS_ROUTE_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson';

export function getPathCoordinates(pathLocationIds, locations) {
  if (!Array.isArray(pathLocationIds) || pathLocationIds.length < 2) {
    return { coordinates: [], missing: [] };
  }

  const byId = new Map(locations.map((location) => [Number(location.id), location]));
  const coordinates = [];
  const missing = [];
  const seenMissing = new Set();

  for (const rawId of pathLocationIds) {
    const id = Number(rawId);
    const location = byId.get(id);
    const latitude = Number(location?.latitude);
    const longitude = Number(location?.longitude);
    if (!location || location.latitude == null || location.longitude == null
      || !Number.isFinite(latitude) || !Number.isFinite(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
      || !isGreaterMumbaiLocation({ latitude, longitude })) {
      if (!seenMissing.has(id)) {
        missing.push(location?.name ?? `Location ${rawId}`);
        seenMissing.add(id);
      }
      continue;
    }

    const last = coordinates.at(-1);
    if (!last || last.locationId !== id) coordinates.push({ locationId: id, latitude, longitude });
  }

  return { coordinates, missing };
}

/**
 * Gets shortest road geometry for the exact ordered Dijkstra graph path.
 * OpenRouteService provides display geometry and road estimates only; it does
 * not choose or reorder stops.
 */
export async function getOrsRoadRoute(pathLocationIds, locations, {
  fetchImpl = globalThis.fetch,
  timeoutMs = 12000,
  signal,
  apiKey = import.meta.env?.VITE_ORS_API_KEY,
} = {}) {
  if (!Array.isArray(pathLocationIds) || pathLocationIds.length < 2) {
    throw new Error('The Dijkstra path does not contain a road segment to display.');
  }

  const { coordinates, missing } = getPathCoordinates(pathLocationIds, locations);
  if (missing.length) {
    throw new Error(`Road geometry needs latitude and longitude for: ${missing.join(', ')}.`);
  }
  if (coordinates.length < 2) {
    throw new Error('The Dijkstra path does not contain two distinct mapped locations.');
  }
  if (!apiKey?.trim()) {
    throw new Error('OpenRouteService API key is missing. Set VITE_ORS_API_KEY and restart the app.');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch is unavailable; the OpenRouteService road route could not be loaded.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const abortRequest = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abortRequest, { once: true });

  try {
    const response = await fetchImpl(ORS_ROUTE_URL, {
      method: 'POST',
      headers: {
        Authorization: apiKey.trim(),
        'Content-Type': 'application/json',
        Accept: 'application/geo+json',
      },
      body: JSON.stringify({
        coordinates: coordinates.map(({ longitude, latitude }) => [longitude, latitude]),
        preference: 'shortest',
        instructions: false,
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`OpenRouteService returned HTTP ${response.status}.`);
    const payload = await response.json();
    const feature = payload?.features?.[0];
    const line = feature?.geometry?.coordinates;
    if (!Array.isArray(line) || line.length < 2) {
      throw new Error(payload?.error?.message || 'OpenRouteService did not return road geometry for this path.');
    }
    if (!pathStaysWithinGreaterMumbai(line)) {
      throw new Error('OpenRouteService road geometry leaves the Greater Mumbai service area; no road route is being shown.');
    }

    const summary = feature.properties?.summary;
    return {
      pathLocationIds: coordinates.map(({ locationId }) => locationId),
      coordinates: line,
      distanceMeters: Number.isFinite(Number(summary?.distance)) ? Number(summary.distance) : null,
      durationSeconds: Number.isFinite(Number(summary?.duration)) ? Number(summary.duration) : null,
    };
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('The OpenRouteService road route request timed out.');
    throw new Error(error?.message || 'The OpenRouteService road route could not be loaded.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortRequest);
  }
}
