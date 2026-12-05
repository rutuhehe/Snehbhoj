import { isGreaterMumbaiLocation, pathStaysWithinGreaterMumbai } from '../../shared/greaterMumbaiServiceArea.js';

const ORS_PROXY_URL = '/api/ors-optimize';
const OSRM_ROUTE_URL = 'https://router.project-osrm.org/route/v1/driving';
const DEFAULT_TIMEOUT_MS = 12000;
const OSRM_TIMEOUT_MS = 8000;
const FALLBACK_SPEED_KMH = 25;

async function postOrs(operation, body, {
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal,
  accept = 'application/json',
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch is unavailable; the route proxy could not be loaded.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const abortRequest = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abortRequest, { once: true });

  try {
    const response = await fetchImpl(`${ORS_PROXY_URL}?operation=${operation}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: accept,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Route proxy returned HTTP ${response.status}.`);
    const payload = await response.json();
    if (payload?.error) throw new Error(payload.error.message || 'The route proxy could not calculate this route.');
    return payload;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error?.name === 'AbortError') throw new Error('The route proxy request timed out.');
    throw new Error(error?.message || 'The route proxy request could not be completed.');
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

function haversineDistanceMeters(first, second) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(second[1] - first[1]);
  const longitudeDelta = radians(second[0] - first[0]);
  const firstLatitude = radians(first[1]);
  const secondLatitude = radians(second[1]);
  const arc = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
}

function routeMetrics(coordinates, distance, duration) {
  const measuredDistance = Number(distance);
  const distanceMeters = distance != null && Number.isFinite(measuredDistance)
    ? measuredDistance
    : coordinates.slice(1).reduce((total, point, index) => total + haversineDistanceMeters(coordinates[index], point), 0);
  const measuredDuration = Number(duration);
  return {
    distanceMeters,
    durationSeconds: duration != null && Number.isFinite(measuredDuration)
      ? measuredDuration
      : (distanceMeters / 1000 / FALLBACK_SPEED_KMH) * 3600,
  };
}

function createNearestNeighborRoute(orderPairs, startLocation = null) {
  const states = orderPairs.map((pair) => ({ ...pair, pickupDone: false, deliveryDone: false }));
  const start = startLocation ?? states[0].pickup;
  const orderedStops = [];
  let current = start;

  while (orderedStops.length < states.length * 2) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const state of states) {
      const candidates = [];
      if (!state.pickupDone) candidates.push({ state, action: 'PICKUP', location: state.pickup });
      else if (!state.deliveryDone) candidates.push({ state, action: 'DELIVERY', location: state.delivery });
      for (const candidate of candidates) {
        const distance = haversineDistanceMeters(current.coordinates, candidate.location.coordinates);
        if (distance < nearestDistance) {
          nearest = candidate;
          nearestDistance = distance;
        }
      }
    }

    if (!nearest) throw new Error('Could not build a local pickup and delivery sequence.');
    if (nearest.action === 'PICKUP') nearest.state.pickupDone = true;
    else nearest.state.deliveryDone = true;
    const { state, action, location } = nearest;
    orderedStops.push({
      sequence: orderedStops.length + 1,
      orderId: state.tiffin.id,
      action,
      locationId: location.id,
      locationName: location.name,
      latitude: location.latitude,
      longitude: location.longitude,
    });
    current = location;
  }

  const pathLocationIds = [start.id, ...orderedStops.map((stop) => stop.locationId)];
  const { coordinates } = getPathCoordinates(pathLocationIds, [start, ...orderPairs.flatMap((pair) => [pair.pickup, pair.delivery])]);
  const line = coordinates.map(({ longitude, latitude }) => [longitude, latitude]);
  const metrics = routeMetrics(line);
  return {
    startLocationId: start.id,
    pathLocationIds,
    orderedStops,
    shipmentCount: states.length,
    ...metrics,
    source: 'nearest-neighbor',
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
  // Orders whose stops cannot be routed are skipped (and reported) instead of failing the whole run.
  const orderPairs = [];
  const skippedOrders = [];
  for (const tiffin of pendingTiffins) {
    try {
      const pickup = getMappedLocation(tiffin.pickup_id, locationsById, `Pickup for tiffin #${tiffin.id}`);
      const delivery = getMappedLocation(tiffin.dest_id, locationsById, `Delivery for tiffin #${tiffin.id}`);
      if (pickup.type !== 'HOME' || delivery.type !== 'OFFICE') {
        throw new Error(`Tiffin #${tiffin.id} must have a HOME pickup and OFFICE delivery.`);
      }
      orderPairs.push({ tiffin, pickup, delivery });
    } catch (error) {
      skippedOrders.push({ orderId: tiffin.id, reason: error.message });
    }
  }
  if (!orderPairs.length) {
    throw new Error(skippedOrders.map((order) => order.reason).join(' '));
  }
  const stopByTaskId = new Map();
  let taskId = 1;
  const shipments = orderPairs.map(({ tiffin, pickup, delivery }) => {
    const pickupTaskId = taskId++;
    const deliveryTaskId = taskId++;
    stopByTaskId.set(pickupTaskId, { orderId: tiffin.id, action: 'PICKUP', location: pickup });
    stopByTaskId.set(deliveryTaskId, { orderId: tiffin.id, action: 'DELIVERY', location: delivery });

    return {
      pickup: { id: pickupTaskId, location: pickup.coordinates },
      delivery: { id: deliveryTaskId, location: delivery.coordinates },
    };
  });

  const distinctLocationIds = new Set([
    ...orderPairs.flatMap((pair) => [pair.pickup.id, pair.delivery.id]),
  ]);
  if (distinctLocationIds.size < 2) {
    throw new Error('At least two locations with valid Greater Mumbai coordinates are required to optimize a route.');
  }

  let start;
  try {
    start = getMappedLocation(startLocationId ?? orderPairs[0].pickup.id, locationsById, 'The route starting point');
  } catch {
    start = orderPairs[0].pickup;
  }

  try {
    const payload = await postOrs('optimize', {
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
    if (orderedStops.length !== orderPairs.length * 2) {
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
      shipmentCount: orderPairs.length,
      skippedOrders,
      distanceMeters,
      durationSeconds,
      source: 'ors',
    };
  } catch (error) {
    if (options.signal?.aborted) throw error;
    return { ...createNearestNeighborRoute(orderPairs, start), skippedOrders };
  }
}

async function getOsrmRoadRoute(coordinates, {
  fetchImpl = globalThis.fetch,
  timeoutMs = OSRM_TIMEOUT_MS,
  signal,
} = {}) {
  const coordinateList = coordinates.map(({ longitude, latitude }) => `${longitude},${latitude}`).join(';');
  const url = `${OSRM_ROUTE_URL}/${coordinateList}?overview=full&geometries=geojson&steps=false`;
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
    if (!Array.isArray(line) || line.length < 2 || !pathStaysWithinGreaterMumbai(line)) {
      throw new Error('OSRM did not return a valid route.');
    }
    return {
      coordinates: line,
      ...routeMetrics(line, route.distance, route.duration),
      source: 'osrm',
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(error?.message || 'OSRM could not return a road route.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortRequest);
  }
}

function getStraightLineRoute(coordinates) {
  const line = coordinates.map(({ longitude, latitude }) => [longitude, latitude]);
  return {
    coordinates: line,
    ...routeMetrics(line),
    source: 'straight-line',
  };
}

/**
 * Gets shortest road geometry for an exact ordered list of waypoints.
 */
export async function getOrsRoadRoute(pathLocationIds, locations, options = {}) {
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
    const payload = await postOrs('directions', {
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
      ...routeMetrics(line, summary?.distance, summary?.duration),
      source: 'ors',
    };
  } catch (error) {
    if (options.signal?.aborted) throw error;
    try {
      return {
        pathLocationIds: coordinates.map(({ locationId }) => locationId),
        ...await getOsrmRoadRoute(coordinates, options),
      };
    } catch (osrmError) {
      if (options.signal?.aborted) throw osrmError;
      return {
        pathLocationIds: coordinates.map(({ locationId }) => locationId),
        ...getStraightLineRoute(coordinates),
      };
    }
  }
}
