import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrsRoadRoute, optimizePendingTiffinRoute } from '../src/services/orsService.js';

const locations = [
  { id: 1, name: 'Collector start', latitude: 19.01, longitude: 72.81 },
  { id: 2, name: 'Pickup', latitude: 19.02, longitude: 72.82 },
  { id: 3, name: 'Delivery', latitude: 19.03, longitude: 72.83 },
];
const tiffinLocations = [
  { id: 1, name: 'Home A', type: 'HOME', latitude: 19.01, longitude: 72.81 },
  { id: 2, name: 'Office A', type: 'OFFICE', latitude: 19.02, longitude: 72.82 },
  { id: 3, name: 'Home B', type: 'HOME', latitude: 19.03, longitude: 72.83 },
  { id: 4, name: 'Office B', type: 'OFFICE', latitude: 19.04, longitude: 72.84 },
  { id: 5, name: 'Hub', type: 'STATION', latitude: 19.05, longitude: 72.85 },
];

test('ORS directions proxy receives shortest preference and longitude-latitude coordinates', async () => {
  let requestUrl = '';
  let requestOptions;
  const result = await getOrsRoadRoute([1, 2, 3], locations, {
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({
          type: 'FeatureCollection',
          features: [{
            geometry: { coordinates: [[72.81, 19.01], [72.82, 19.02], [72.83, 19.03]] },
            properties: { summary: { distance: 4200, duration: 900 } },
          }],
        }),
      };
    },
  });

  assert.equal(requestUrl, '/api/ors-optimize?operation=directions');
  assert.equal(requestOptions.method, 'POST');
  assert.equal(requestOptions.headers.Authorization, undefined);
  assert.equal(requestOptions.headers.Accept, 'application/geo+json');
  assert.deepEqual(JSON.parse(requestOptions.body), {
    coordinates: [[72.81, 19.01], [72.82, 19.02], [72.83, 19.03]],
    preference: 'shortest',
    instructions: false,
  });
  assert.deepEqual(result.pathLocationIds, [1, 2, 3]);
  assert.deepEqual(result.coordinates, [[72.81, 19.01], [72.82, 19.02], [72.83, 19.03]]);
  assert.equal(result.distanceMeters, 4200);
  assert.equal(result.durationSeconds, 900);
  assert.equal(result.source, 'ors');
});

test('The route proxy is not called if an ordered location lacks geographic coordinates', async () => {
  let called = false;
  await assert.rejects(getOrsRoadRoute([1, 99], locations, {
    fetchImpl: async () => { called = true; },
  }), /Location 99/);
  assert.equal(called, false);
});

test('Proxy failure falls back to OSRM road geometry', async () => {
  const requestedUrls = [];
  const result = await getOrsRoadRoute([1, 2], locations, {
    fetchImpl: async (url) => {
      requestedUrls.push(url);
      if (url.startsWith('/api/ors-optimize')) return { ok: false, status: 502 };
      return {
        ok: true,
        json: async () => ({
          code: 'Ok',
          routes: [{
            distance: 2400,
            duration: 540,
            geometry: { coordinates: [[72.81, 19.01], [72.82, 19.02]] },
          }],
        }),
      };
    },
  });

  assert.equal(requestedUrls[0], '/api/ors-optimize?operation=directions');
  assert.match(requestedUrls[1], /^https:\/\/router\.project-osrm\.org\/route\/v1\/driving\/72\.81,19\.01;72\.82,19\.02\?/);
  assert.equal(result.source, 'osrm');
  assert.equal(result.distanceMeters, 2400);
  assert.equal(result.durationSeconds, 540);
});

test('Proxy and OSRM timeouts fall back to a direct Haversine route', async () => {
  const result = await getOrsRoadRoute([1, 2], locations, {
    timeoutMs: 5,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }),
  });

  assert.equal(result.source, 'straight-line');
  assert.ok(result.distanceMeters > 0);
  assert.ok(result.durationSeconds > 0);
  assert.deepEqual(result.coordinates, [[72.81, 19.01], [72.82, 19.02]]);
});

test('The route proxy is not called for a waypoint outside Greater Mumbai', async () => {
  let called = false;
  await assert.rejects(getOrsRoadRoute([1, 2], [
    locations[0], { ...locations[1], latitude: 19.2183, longitude: 72.9781 },
  ], { fetchImpl: async () => { called = true; } }), /Pickup/);
  assert.equal(called, false);
});

test('Unusable ORS and OSRM geometries fall back to direct stop connections', async () => {
  let requestCount = 0;
  const result = await getOrsRoadRoute([1, 2], locations, {
    fetchImpl: async () => {
      requestCount += 1;
      if (requestCount === 1) {
        return {
          ok: true,
          json: async () => ({
            features: [{
              geometry: { coordinates: [[72.81, 19.01], [73.02, 19.03]] },
              properties: { summary: { distance: 1000, duration: 300 } },
            }],
          }),
        };
      }
      return { ok: false, status: 503 };
    },
  });

  assert.equal(requestCount, 2);
  assert.equal(result.source, 'straight-line');
  assert.ok(result.distanceMeters > 0);
  assert.ok(result.durationSeconds > 0);
});

test('ORS optimizes pending tiffins as paired shipments from the selected hub', async () => {
  let requestUrl = '';
  let requestOptions;
  const result = await optimizePendingTiffinRoute([
    { id: 10, pickup_id: 1, dest_id: 2, status: 'PENDING' },
    { id: 11, pickup_id: 3, dest_id: 4, status: 'PENDING' },
    { id: 12, pickup_id: 1, dest_id: 4, status: 'DELIVERED' },
  ], tiffinLocations, 5, {
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({
          summary: { distance: 9400, duration: 1800 },
          unassigned: [],
          routes: [{
            vehicle: 1,
            distance: 9400,
            duration: 1800,
            steps: [
              { type: 'start' },
              { type: 'pickup', id: 3 },
              { type: 'pickup', id: 1 },
              { type: 'delivery', id: 2 },
              { type: 'delivery', id: 4 },
            ],
          }],
        }),
      };
    },
  });

  assert.equal(requestUrl, '/api/ors-optimize?operation=optimize');
  assert.equal(requestOptions.headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(requestOptions.body), {
    vehicles: [{
      id: 1,
      profile: 'driving-car',
      start: [72.85, 19.05],
      costs: { per_hour: 0, per_km: 1 },
    }],
    shipments: [
      { pickup: { id: 1, location: [72.81, 19.01] }, delivery: { id: 2, location: [72.82, 19.02] } },
      { pickup: { id: 3, location: [72.83, 19.03] }, delivery: { id: 4, location: [72.84, 19.04] } },
    ],
  });
  assert.deepEqual(result.pathLocationIds, [5, 3, 1, 2, 4]);
  assert.deepEqual(result.orderedStops.map(({ orderId, action }) => [orderId, action]), [
    [11, 'PICKUP'],
    [10, 'PICKUP'],
    [10, 'DELIVERY'],
    [11, 'DELIVERY'],
  ]);
  assert.equal(result.distanceMeters, 9400);
  assert.equal(result.durationSeconds, 1800);
  assert.equal(result.shipmentCount, 2);
  assert.equal(result.source, 'ors');
});

test('Missing pending orders reject while proxy failures use nearest-neighbor order', async () => {
  await assert.rejects(
    optimizePendingTiffinRoute([{ id: 3, pickup_id: 1, dest_id: 2, status: 'DELIVERED' }], tiffinLocations),
    /No pending tiffin deliveries/,
  );
  const result = await optimizePendingTiffinRoute([
    { id: 10, pickup_id: 1, dest_id: 2, status: 'PENDING' },
    { id: 11, pickup_id: 3, dest_id: 4, status: 'PENDING' },
  ], tiffinLocations, 5, {
    fetchImpl: async () => { throw new TypeError('Failed to fetch'); },
  });

  assert.equal(result.source, 'nearest-neighbor');
  assert.equal(result.startLocationId, 5);
  assert.equal(result.pathLocationIds[0], 5);
  assert.equal(result.orderedStops.length, 4);
  assert.equal(result.orderedStops[0].action, 'PICKUP');
  for (const orderId of [10, 11]) {
    const pickupIndex = result.orderedStops.findIndex((stop) => stop.orderId === orderId && stop.action === 'PICKUP');
    const deliveryIndex = result.orderedStops.findIndex((stop) => stop.orderId === orderId && stop.action === 'DELIVERY');
    assert.ok(pickupIndex < deliveryIndex);
  }
});

test('Pending orders with unroutable stops are skipped and reported instead of failing the run', async () => {
  const result = await optimizePendingTiffinRoute([
    { id: 10, pickup_id: 1, dest_id: 2, status: 'PENDING' },
    { id: 11, pickup_id: 99, dest_id: 4, status: 'PENDING' },
  ], tiffinLocations, 5, {
    fetchImpl: async () => { throw new TypeError('Failed to fetch'); },
  });
  assert.equal(result.shipmentCount, 1);
  assert.deepEqual(result.skippedOrders.map((order) => order.orderId), [11]);
  assert.deepEqual(result.orderedStops.map(({ orderId, action }) => [orderId, action]), [[10, 'PICKUP'], [10, 'DELIVERY']]);
});
