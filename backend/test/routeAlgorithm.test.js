import test from 'node:test';
import assert from 'node:assert/strict';
import { dijkstra } from '../src/routeAlgorithm.js';

const locations = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];

test('Dijkstra returns minimum travel time and path', () => {
  const result = dijkstra(locations, [
    { from_id: 1, to_id: 2, time_min: 3, blocked: false },
    { from_id: 2, to_id: 3, time_min: 4, blocked: false },
    { from_id: 1, to_id: 3, time_min: 12, blocked: false },
  ], 1, 3);
  assert.deepEqual(result, { locationIds: [1, 2, 3], timeMin: 7 });
});

test('Dijkstra excludes blocked connections', () => {
  const result = dijkstra(locations, [
    { from_id: 1, to_id: 2, time_min: 3, blocked: true },
    { from_id: 1, to_id: 3, time_min: 8, blocked: false },
    { from_id: 3, to_id: 2, time_min: 2, blocked: false },
  ], 1, 2);
  assert.deepEqual(result, { locationIds: [1, 3, 2], timeMin: 10 });
});

test('Dijkstra reports unreachable stops', () => {
  assert.equal(dijkstra(locations, [{ from_id: 1, to_id: 2, time_min: 2, blocked: false }], 1, 4), null);
});

test('Dijkstra ignores invalid and non-positive connection travel times', () => {
  const result = dijkstra(locations, [
    { from_id: 1, to_id: 2, time_min: 0, blocked: false },
    { from_id: 2, to_id: 3, time_min: -2, blocked: false },
    { from_id: 3, to_id: 4, time_min: Number.NaN, blocked: false },
    { from_id: 1, to_id: 4, time_min: 9, blocked: false },
  ], 1, 4);
  assert.deepEqual(result, { locationIds: [1, 4], timeMin: 9 });
});
