import { isGreaterMumbaiLocation, pathStaysWithinGreaterMumbai } from '../../shared/greaterMumbaiServiceArea.js';

const ORS_ROUTE_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson';
const ORS_OPTIMIZATION_URL = 'https://api.openrouteservice.org/optimization';
const DEFAULT_TIMEOUT_MS = 12000;
const CONFIGURED_ORS_API_KEY = import.meta.env?.VITE_ORS_API_KEY?.trim();

async function postOrs(url, body, {
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal,
  apiKey = CONFIGURED_ORS_API_KEY,
  accept = 'application/json',
} = {}) {
  if (!apiKey?.trim()) {
    throw new Error('OpenRouteService API key is missing. Set VITE_ORS_API_KEY and restart the app.');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch is unavailable; the OpenRouteService request could not be loaded.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const abortRequest = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abortRequest, { once: true });

  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: apiKey.trim(),
        'Content-Type': 'application/json',
        Accept: accept,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`OpenRouteService returned HTTP ${response.status}.`);
    const payload = await response.json();
    if (payload?.error) throw new Error(payload.error.message || 'OpenRouteService could not calculate this route.');
    return payload;
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('The OpenRouteService request timed out.');
    throw new Error(error?.message || 'The OpenRouteService request could not be completed.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortRequest);
  }
}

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

function getMappedLocation(locationId, locationsById, label) {
  const location = locationsById.get(Number(locationId));
  const latitude = Number(location?.latitude);
  const longitude = Number(location?.longitude);
  if (!location || location.latitude == null || location.longitude == null
    || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || !isGreaterMumbaiLocation({ latitude, longitude })) {
    throw new Error(`${label} needs valid Greater Mumbai latitude and longitude.`);
  }
  return {
    id: Number(location.id),
    name: location.name,
    type: location.type,
    latitude,
    longitude,
    coordinates: [longitude, latitude],
  };
}

/**
 * Optimizes pending Home-to-Office shipments for shortest distance.
 */
export async function optimizePendingTiffinRoute(tiffins, locations, startLocationId, options = {}) {
  const pendingTiffins = (tiffins ?? []).filter((tiffin) => tiffin.status === 'PENDING');
  if (!pendingTiffins.length) {
    throw new Error('No pending tiffin deliveries are available for route optimization.');
  }

  const locationsById = new Map(locations.map((location) => [Number(location.id), location]));
  const stopByTaskId = new Map();
  let taskId = 1;
  const shipments = pendingTiffins.map((tiffin) => {
    const pickup = getMappedLocation(tiffin.pickup_id, locationsById, `Pickup for tiffin #${tiffin.id}`);
    const delivery = getMappedLocation(tiffin.dest_id, locationsById, `Delivery for tiffin #${tiffin.id}`);
    if (pickup.type !== 'HOME' || delivery.type !== 'OFFICE') {
      throw new Error(`Tiffin #${tiffin.id} must have a HOME pickup and OFFICE delivery.`);
    }

    const pickupTaskId = taskId++;
    const deliveryTaskId = taskId++;
    stopByTaskId.set(pickupTaskId, { orderId: tiffin.id, action: 'PICKUP', location: pickup });
    stopByTaskId.set(deliveryTaskId, { orderId: tiffin.id, action: 'DELIVERY', location: delivery });

    return {
      pickup: { id: pickupTaskId, location: pickup.coordinates },
      delivery: { id: deliveryTaskId, location: delivery.coordinates },
    };
  });

  const firstPickupId = pendingTiffins[0].pickup_id;
  const start = getMappedLocation(
    startLocationId ?? firstPickupId,
    locationsById,
    'The route starting point',
  );
  const distinctLocationIds = new Set([
    start.id,
    ...Array.from(stopByTaskId.values(), (stop) => stop.location.id),
  ]);
  if (distinctLocationIds.size < 2) {
    throw new Error('At least two locations with valid Greater Mumbai coordinates are required to optimize a route.');
  }

  const payload = await postOrs(ORS_OPTIMIZATION_URL, {
    vehicles: [{
      id: 1,
      profile: 'driving-car',
      start: start.coordinates,
      costs: { per_hour: 0, per_km: 1 },
    }],
    shipments,
  }, options);

  if (payload.unassigned?.length) {
    throw new Error(`OpenRouteService could not assign ${payload.unassigned.length} pending delivery stop(s).`);
  }
  const route = payload.routes?.find((item) => Number(item.vehicle) === 1) ?? payload.routes?.[0];
  if (!route) {
    throw new Error(payload?.error?.message || 'OpenRouteService did not return an optimized route.');
  }

  const stopSteps = (route.steps ?? []).filter((step) => step.type === 'pickup' || step.type === 'delivery');
  const orderedStops = stopSteps.map((step, index) => {
    const stop = stopByTaskId.get(Number(step.id));
    if (!stop || (step.type === 'pickup' && stop.action !== 'PICKUP')
      || (step.type === 'delivery' && stop.action !== 'DELIVERY')) {
      throw new Error('OpenRouteService returned an invalid optimized stop sequence.');
    }
    return {
      sequence: index + 1,
      orderId: stop.orderId,
      action: stop.action,
      locationId: stop.location.id,
      locationName: stop.location.name,
      latitude: stop.location.latitude,
      longitude: stop.location.longitude,
    };
  });
  if (orderedStops.length !== pendingTiffins.length * 2) {
    throw new Error('OpenRouteService did not return every pending pickup and delivery stop.');
  }

  const distanceMeters = Number(route.distance ?? payload.summary?.distance);
  const durationSeconds = Number(route.duration ?? payload.summary?.duration);
  if (!Number.isFinite(distanceMeters) || !Number.isFinite(durationSeconds)) {
    throw new Error('OpenRouteService did not return route distance and duration.');
  }

  return {
    startLocationId: start.id,
    pathLocationIds: [start.id, ...orderedStops.map((stop) => stop.locationId)],
    orderedStops,
    shipmentCount: pendingTiffins.length,
    distanceMeters,
    durationSeconds,
  };
}

/**
 * Gets shortest road geometry for an exact ordered list of waypoints.
 */
export async function getOrsRoadRoute(pathLocationIds, locations, {
  ...options
} = {}) {
  if (!Array.isArray(pathLocationIds) || pathLocationIds.length < 2) {
    throw new Error('The ordered route does not contain a road segment to display.');
  }

  const { coordinates, missing } = getPathCoordinates(pathLocationIds, locations);
  if (missing.length) {
    throw new Error(`Road geometry needs latitude and longitude for: ${missing.join(', ')}.`);
  }
  if (coordinates.length < 2) {
    throw new Error('The ordered route does not contain two distinct mapped locations.');
  }
  try {
    const payload = await postOrs(ORS_ROUTE_URL, {
      coordinates: coordinates.map(({ longitude, latitude }) => [longitude, latitude]),
      preference: 'shortest',
      instructions: false,
    }, { ...options, accept: 'application/geo+json' });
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
    throw new Error(error?.message || 'The OpenRouteService road route could not be loaded.');
  }
}
