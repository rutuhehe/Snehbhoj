import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAndPersistRun } from '../src/optimize.js';

const locations = [
  { id: 1, name: 'Station', type: 'STATION', latitude: 19.01, longitude: 72.81 },
  { id: 2, name: 'Home', type: 'HOME', latitude: 19.02, longitude: 72.82 },
  { id: 3, name: 'Office', type: 'OFFICE', latitude: 19.03, longitude: 72.83 },
  { id: 4, name: 'Via', type: 'STATION', latitude: 19.015, longitude: 72.815 },
];
const connections = [
  { id: 1, from_id: 1, to_id: 4, time_min: 2, blocked: false },
  { id: 2, from_id: 4, to_id: 2, time_min: 2, blocked: false },
  { id: 3, from_id: 2, to_id: 3, time_min: 3, blocked: false },
  { id: 4, from_id: 1, to_id: 2, time_min: 20, blocked: true },
];
const collectors = [{ id: 7, name: 'Collector', capacity: 2, start_location_id: 1, status: 'ACTIVE' }];
const orders = [{ id: 31, pickup_id: 2, dest_id: 3, collector_id: 7, deadline_min: 4, status: 'ASSIGNED' }];

function fakeSupabase(orderRows = orders, collectorRows = collectors, connectionRows = connections, locationRows = locations) {
  const tables = { locations: locationRows, connections: connectionRows, collectors: collectorRows, tiffin_orders: orderRows, route_runs: [{ id: 88, created_at: '2026-01-01T00:00:00.000Z' }] };
  let persisted = null;
  const from = (name) => {
    const query = {
      select: () => query,
      in: (_column, ids) => { query.ids = ids.map(Number); return query; },
      eq: (_column, id) => { query.eqId = Number(id); return query; },
      single: () => { query.singleResult = true; return query; },
      then: (resolve, reject) => {
        const rows = (tables[name] ?? []).filter((row) => (query.eqId === undefined || Number(row.id) === query.eqId) && (!query.ids || query.ids.includes(Number(row.id))));
        return Promise.resolve({ data: query.singleResult ? rows[0] : rows, error: null }).then(resolve, reject);
      },
    };
    return query;
  };
  return {
    from,
    rpc: async (_name, args) => { persisted = args; return { data: 88, error: null }; },
    getPersisted: () => persisted,
  };
}

test('route calculation uses Dijkstra segments, computes deadline warnings, and persists one RPC', async () => {
  const supabase = fakeSupabase();
  const result = await calculateAndPersistRun({
    supabase,
    assignments: [{
      collector_id: 7,
      tiffin_order_ids: [31],
      stops: [
        { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
        { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31] },
        { sequence: 2, location_id: 3, action: 'DROP', tiffin_order_ids: [31] },
      ],
    }],
  });
  assert.equal(result.run_id, 88);
  assert.equal(result.summary.optimized_time, 7);
  assert.deepEqual(result.routes[0].path_location_ids, [1, 4, 2, 3]);
  assert.deepEqual(result.warnings, [{ tiffin_id: 31, collector_id: 7, dest_id: 3, arrival_min: 7, deadline_min: 4, delay_min: 3 }]);
  assert.equal(supabase.getPersisted().p_routes[0].stops[1].action, 'VIA');
});

test('route calculation handles multiple orders sharing pickup and drop locations in the ordered stop sequence', async () => {
  const twoOrders = [orders[0], { ...orders[0], id: 32, deadline_min: 99 }];
  const supabase = fakeSupabase(twoOrders);
  const result = await calculateAndPersistRun({
    supabase,
    assignments: [{
      collector_id: 7,
      tiffin_order_ids: [31, 32],
      stops: [
        { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
        { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31, 32] },
        { sequence: 2, location_id: 3, action: 'DROP', tiffin_order_ids: [31, 32] },
      ],
    }],
  });

  assert.deepEqual(result.routes[0].tiffin_ids, [31, 32]);
  assert.deepEqual(result.routes[0].path_location_ids, [1, 4, 2, 3]);
  assert.deepEqual(result.routes[0].stops.map((stop) => stop.action), ['START', 'VIA', 'PICKUP', 'DROP']);
  assert.deepEqual(result.routes[0].stops[2].tiffin_ids, [31, 32]);
  assert.deepEqual(result.routes[0].stops[3].tiffin_ids, [31, 32]);
  assert.equal(supabase.getPersisted().p_routes.length, 1);
});

test('a disconnected unblocked graph is rejected and no route run is persisted', async () => {
  const supabase = fakeSupabase(orders, collectors, [connections[0], connections[1]]);
  await assert.rejects(() => calculateAndPersistRun({
    supabase,
    assignments: [{
      collector_id: 7,
      tiffin_order_ids: [31],
      stops: [
        { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
        { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31] },
        { sequence: 2, location_id: 3, action: 'DROP', tiffin_order_ids: [31] },
      ],
    }],
  }), /No unblocked route connects Home to Office/);
  assert.equal(supabase.getPersisted(), null);
});

test('collector start must connect to the first pickup before route calculation can continue', async () => {
  const supabase = fakeSupabase(orders, collectors, [connections[2]]);
  await assert.rejects(() => calculateAndPersistRun({
    supabase,
    assignments: [{
      collector_id: 7,
      tiffin_order_ids: [31],
      stops: [
        { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
        { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31] },
        { sequence: 2, location_id: 3, action: 'DROP', tiffin_order_ids: [31] },
      ],
    }],
  }), /No unblocked route connects Station to Home/);
  assert.equal(supabase.getPersisted(), null);
});

test('connections through an out-of-area intermediate location are filtered before Dijkstra', async () => {
  const outsideLocation = { id: 5, name: 'Outside area', type: 'STATION', latitude: 19.2183, longitude: 72.9781 };
  const connectionRows = [
    { id: 1, from_id: 1, to_id: 2, time_min: 2, blocked: false },
    { id: 5, from_id: 2, to_id: 5, time_min: 2, blocked: false },
    { id: 6, from_id: 5, to_id: 3, time_min: 2, blocked: false },
  ];
  const supabase = fakeSupabase(orders, collectors, connectionRows, [...locations, outsideLocation]);
  await assert.rejects(() => calculateAndPersistRun({
    supabase,
    assignments: [{
      collector_id: 7,
      tiffin_order_ids: [31],
      stops: [
        { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
        { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31] },
        { sequence: 2, location_id: 3, action: 'DROP', tiffin_order_ids: [31] },
      ],
    }],
  }), /No unblocked route connects Home to Office/);
  assert.equal(supabase.getPersisted(), null);
});

test('route validation rejects an order assigned to another collector before persistence', async () => {
  const supabase = fakeSupabase([{ ...orders[0], collector_id: 99 }]);
  await assert.rejects(() => calculateAndPersistRun({
    supabase,
    assignments: [{ collector_id: 7, tiffin_order_ids: [31], stops: [
      { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
      { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31] },
      { sequence: 2, location_id: 3, action: 'DROP', tiffin_order_ids: [31] },
    ] }],
  }), /assigned to collector/i);
  assert.equal(supabase.getPersisted(), null);
});

test('route validation rejects an inactive collector before persistence', async () => {
  const supabase = fakeSupabase(orders, [{ ...collectors[0], status: 'INACTIVE' }]);
  await assert.rejects(() => calculateAndPersistRun({
    supabase,
    assignments: [{ collector_id: 7, tiffin_order_ids: [31], stops: [
      { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
      { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31] },
      { sequence: 2, location_id: 3, action: 'DROP', tiffin_order_ids: [31] },
    ] }],
  }), /inactive/i);
  assert.equal(supabase.getPersisted(), null);
});

test('route planning rejects an out-of-area stop before persistence', async () => {
  const outsideLocations = [...locations, { id: 5, name: 'Thane', type: 'OFFICE', latitude: 19.2183, longitude: 72.9781 }];
  const originalFrom = fakeSupabase;
  const supabase = originalFrom();
  const originalFromMethod = supabase.from;
  supabase.from = (table) => {
    if (table !== 'locations') return originalFromMethod(table);
    return { select: () => Promise.resolve({ data: outsideLocations, error: null }) };
  };
  await assert.rejects(() => calculateAndPersistRun({
    supabase,
    assignments: [{ collector_id: 7, tiffin_order_ids: [31], stops: [
      { sequence: 0, location_id: 1, action: 'START', tiffin_order_ids: [] },
      { sequence: 1, location_id: 2, action: 'PICKUP', tiffin_order_ids: [31] },
      { sequence: 2, location_id: 5, action: 'DROP', tiffin_order_ids: [31] },
    ] }],
  }), /inside Greater Mumbai/);
  assert.equal(supabase.getPersisted(), null);
});
