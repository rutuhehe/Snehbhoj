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

test('ORS receives shortest preference and Dijkstra path coordinates in longitude-latitude order', async () => {
  let requestUrl = '';
  let requestOptions;
  const result = await getOrsRoadRoute([1, 2, 3], locations, {
    apiKey: 'test-key',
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

  assert.equal(requestUrl, 'https://api.openrouteservice.org/v2/directions/driving-car/geojson');
  assert.equal(requestOptions.method, 'POST');
  assert.equal(requestOptions.headers.Authorization, 'test-key');
  assert.deepEqual(JSON.parse(requestOptions.body), {
    coordinates: [[72.81, 19.01], [72.82, 19.02], [72.83, 19.03]],
    preference: 'shortest',
    instructions: false,
  });
  assert.deepEqual(result.pathLocationIds, [1, 2, 3]);
  assert.deepEqual(result.coordinates, [[72.81, 19.01], [72.82, 19.02], [72.83, 19.03]]);
  assert.equal(result.distanceMeters, 4200);
  assert.equal(result.durationSeconds, 900);
});

test('ORS is not called if a Dijkstra path location lacks geographic coordinates', async () => {
  let called = false;
  await assert.rejects(getOrsRoadRoute([1, 99], locations, {
    apiKey: 'test-key',
    fetchImpl: async () => { called = true; },
  }), /Location 99/);
  assert.equal(called, false);
});

test('ORS missing API key, no-route and HTTP failure responses are reported clearly', async () => {
  let called = false;
  await assert.rejects(getOrsRoadRoute([1, 2], locations, {
    apiKey: '',
    fetchImpl: async () => { called = true; },
  }), /VITE_ORS_API_KEY/);
  assert.equal(called, false);
  await assert.rejects(getOrsRoadRoute([1, 2], locations, {
    apiKey: 'test-key',
    fetchImpl: async () => ({ ok: true, json: async () => ({ error: { message: 'No route found' } }) }),
  }), /No route found/);
  await assert.rejects(getOrsRoadRoute([1, 2], locations, {
    apiKey: 'test-key',
    fetchImpl: async () => ({ ok: false, status: 503 }),
  }), /HTTP 503/);
});

test('ORS requests time out instead of leaving the map in a loading state', async () => {
  await assert.rejects(getOrsRoadRoute([1, 2], locations, {
    apiKey: 'test-key',
    timeoutMs: 5,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }),
  }), /timed out/);
});

test('ORS is not called for a waypoint outside Greater Mumbai', async () => {
  let called = false;
  await assert.rejects(getOrsRoadRoute([1, 2], [
    locations[0], { ...locations[1], latitude: 19.2183, longitude: 72.9781 },
  ], { apiKey: 'test-key', fetchImpl: async () => { called = true; } }), /Pickup/);
  assert.equal(called, false);
});

test('ORS geometry that leaves Greater Mumbai is rejected instead of displayed', async () => {
  await assert.rejects(getOrsRoadRoute([1, 2], locations, {
    apiKey: 'test-key',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        features: [{
          geometry: { coordinates: [[72.81, 19.01], [73.02, 19.03]] },
          properties: { summary: { distance: 1000, duration: 300 } },
        }],
      }),
    }),
  }), /leaves the Greater Mumbai service area/);
});

test('ORS optimizes pending tiffins as paired shipments from the selected hub', async () => {
  let requestUrl = '';
  let requestOptions;
  const result = await optimizePendingTiffinRoute([
    { id: 10, pickup_id: 1, dest_id: 2, status: 'PENDING' },
    { id: 11, pickup_id: 3, dest_id: 4, status: 'PENDING' },
    { id: 12, pickup_id: 1, dest_id: 4, status: 'DELIVERED' },
  ], tiffinLocations, 5, {
    apiKey: 'test-key',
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

  assert.equal(requestUrl, 'https://api.openrouteservice.org/optimization');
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
});

test('ORS optimization rejects missing pending orders and incomplete optimization results', async () => {
  await assert.rejects(
    optimizePendingTiffinRoute([{ id: 3, pickup_id: 1, dest_id: 2, status: 'DELIVERED' }], tiffinLocations),
    /No pending tiffin deliveries/,
  );
  await assert.rejects(
    optimizePendingTiffinRoute([{ id: 10, pickup_id: 1, dest_id: 2, status: 'PENDING' }], tiffinLocations, null, {
      apiKey: 'test-key',
      fetchImpl: async () => ({ ok: true, json: async () => ({ unassigned: [{ id: 1 }], routes: [] }) }),
    }),
    /could not assign 1 pending delivery stop/,
  );
});
