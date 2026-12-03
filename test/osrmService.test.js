import test from 'node:test';
import assert from 'node:assert/strict';
import { getOsrmRoadRoute } from '../src/services/osrmService.js';

const locations = [
  { id: 1, name: 'Collector start', latitude: 19.01, longitude: 72.81 },
  { id: 2, name: 'Pickup', latitude: 19.02, longitude: 72.82 },
  { id: 3, name: 'Delivery', latitude: 19.03, longitude: 72.83 },
];

test('OSRM receives Dijkstra path coordinates in their original order and returns road metrics', async () => {
  let requestedUrl = '';
  const result = await getOsrmRoadRoute([1, 2, 3], locations, {
    fetchImpl: async (url) => {
      requestedUrl = url;
      return {
        ok: true,
        json: async () => ({
          code: 'Ok',
          routes: [{
            distance: 4200,
            duration: 900,
            geometry: { coordinates: [[72.81, 19.01], [72.82, 19.02], [72.83, 19.03]] },
          }],
        }),
      };
    },
  });

  assert.match(requestedUrl, /72\.81,19\.01;72\.82,19\.02;72\.83,19\.03/);
  assert.deepEqual(result.pathLocationIds, [1, 2, 3]);
  assert.deepEqual(result.coordinates, [[72.81, 19.01], [72.82, 19.02], [72.83, 19.03]]);
  assert.equal(result.distanceMeters, 4200);
  assert.equal(result.durationSeconds, 900);
});

test('OSRM is not called if a Dijkstra path location lacks geographic coordinates', async () => {
  let called = false;
  await assert.rejects(getOsrmRoadRoute([1, 99], locations, {
    fetchImpl: async () => { called = true; },
  }), /Location 99/);
  assert.equal(called, false);
});

test('OSRM no-route and HTTP failure responses are reported as unavailable', async () => {
  await assert.rejects(getOsrmRoadRoute([1, 2], locations, {
    fetchImpl: async () => ({ ok: true, json: async () => ({ code: 'NoRoute', message: 'No route found' }) }),
  }), /No route found/);
  await assert.rejects(getOsrmRoadRoute([1, 2], locations, {
    fetchImpl: async () => ({ ok: false, status: 503 }),
  }), /HTTP 503/);
});

test('OSRM requests time out instead of leaving the map in a loading state', async () => {
  await assert.rejects(getOsrmRoadRoute([1, 2], locations, {
    timeoutMs: 5,
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }),
  }), /timed out/);
});

test('OSRM is not called for a waypoint outside Greater Mumbai', async () => {
  let called = false;
  await assert.rejects(getOsrmRoadRoute([1, 2], [
    locations[0], { ...locations[1], latitude: 19.2183, longitude: 72.9781 },
  ], { fetchImpl: async () => { called = true; } }), /Pickup/);
  assert.equal(called, false);
});

test('OSRM geometry that leaves Greater Mumbai is rejected instead of displayed', async () => {
  await assert.rejects(getOsrmRoadRoute([1, 2], locations, {
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ code: 'Ok', routes: [{ distance: 1000, duration: 300, geometry: { coordinates: [[72.81, 19.01], [73.02, 19.03]] } }] }),
    }),
  }), /leaves the Greater Mumbai service area/);
});
