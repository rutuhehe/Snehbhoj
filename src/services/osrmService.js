import { isGreaterMumbaiLocation, pathStaysWithinGreaterMumbai } from '../../shared/greaterMumbaiServiceArea.js';

const OSRM_ROUTE_URL = 'https://router.project-osrm.org/route/v1/driving';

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
 * Gets road geometry for the exact ordered Dijkstra graph path. OSRM supplies
 * display geometry and road estimates only; it does not choose or reorder stops.
 */
export async function getOsrmRoadRoute(pathLocationIds, locations, {
  fetchImpl = globalThis.fetch,
  timeoutMs = 12000,
  signal,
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

  const coordinateList = coordinates.map(({ longitude, latitude }) => `${longitude},${latitude}`).join(';');
  const url = `${OSRM_ROUTE_URL}/${coordinateList}?overview=full&geometries=geojson&steps=false&continue_straight=true`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const abortRequest = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abortRequest, { once: true });

  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`OSRM returned HTTP ${response.status}.`);
    const payload = await response.json();
    const route = payload?.code === 'Ok' ? payload.routes?.[0] : null;
    const line = route?.geometry?.coordinates;
    if (!Array.isArray(line) || line.length < 2) {
      throw new Error(payload?.message || 'OSRM did not return road geometry for this path.');
    }
    if (!pathStaysWithinGreaterMumbai(line)) {
      throw new Error('OSRM road geometry leaves the Greater Mumbai service area; no road route is being shown.');
    }

    return {
      pathLocationIds: coordinates.map(({ locationId }) => locationId),
      coordinates: line,
      distanceMeters: Number.isFinite(Number(route.distance)) ? Number(route.distance) : null,
      durationSeconds: Number.isFinite(Number(route.duration)) ? Number(route.duration) : null,
    };
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The OSRM road route request timed out.');
    throw new Error(error.message || 'The OSRM road route could not be loaded.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortRequest);
  }
}
