import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrsRoadRoute } from '../src/services/orsService.js';

const locations = [
  { id: 1, name: 'Collector start', latitude: 19.01, longitude: 72.81 },
  { id: 2, name: 'Pickup', latitude: 19.02, longitude: 72.82 },
  { id: 3, name: 'Delivery', latitude: 19.03, longitude: 72.83 },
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
