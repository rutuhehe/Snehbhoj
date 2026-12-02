// In-memory "fake backend" used ONLY in mock mode (VITE_USE_MOCK=true).
//
// It stands in for the Express + Supabase backend so the UI can be demonstrated on its own.
// It performs plain CRUD and basic validation. It deliberately does NOT implement any
// routing algorithm, so route optimisation is only available with the real backend.
//
// State is saved to localStorage so a page refresh keeps what you entered.

import { ApiError } from './api';

const STORAGE_KEY = 'tiffin-trail-mock-db-v2';
const LATENCY_MS = 250;

const emptyState = () => ({ locations: [], edges: [], tiffins: [], collectors: [] });
const clone = (value) => JSON.parse(JSON.stringify(value));

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...emptyState(), ...JSON.parse(raw) };
  } catch {
    /* storage unavailable or corrupt: start empty */
  }
  return emptyState();
}

let state = loadState();

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore: the app still works without persistence */
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Wraps a synchronous handler so it behaves like an async HTTP call.
const op =
  (handler) =>
  async (...args) => {
    await wait(LATENCY_MS);
    const result = handler(...args);
    saveState();
    return clone(result);
  };

const fail = (status, message) => {
  throw new ApiError(message, status);
};
const nextId = (items) => items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
const isPositiveInt = (v) => Number.isInteger(Number(v)) && Number(v) > 0;
const findOrFail = (items, id, label) => {
  const item = items.find((i) => i.id === Number(id));
  if (!item) fail(404, `${label} ${id} was not found.`);
  return item;
};
const locationById = (id) => state.locations.find((l) => l.id === Number(id));

// ---------- locations ----------
function checkLocation(p) {
  if (!p.name || !String(p.name).trim()) fail(400, 'Location name is required.');
  if (!['HOME', 'STATION', 'OFFICE'].includes(p.type)) fail(400, 'Location type must be HOME, STATION or OFFICE.');
  if (!Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) fail(400, 'Location x and y must be numbers.');
}

const locations = {
  list: op(() => state.locations),
  create: op((p) => {
    checkLocation(p);
    const item = { id: nextId(state.locations), name: String(p.name).trim(), type: p.type, x: Number(p.x), y: Number(p.y) };
    state.locations.push(item);
    return item;
  }),
  update: op((id, p) => {
    const item = findOrFail(state.locations, id, 'Location');
    checkLocation({ ...item, ...p });
    Object.assign(item, { name: String(p.name ?? item.name).trim(), type: p.type ?? item.type, x: Number(p.x ?? item.x), y: Number(p.y ?? item.y) });
    return item;
  }),
  remove: op((id) => {
    const item = findOrFail(state.locations, id, 'Location');
    const usedByTiffins = state.tiffins.filter((t) => t.pickup_id === item.id || t.dest_id === item.id).length;
    const usedByCollectors = state.collectors.filter((c) => c.start_location_id === item.id).length;
    if (usedByTiffins || usedByCollectors) {
      fail(409, `"${item.name}" is used by ${usedByTiffins} tiffin order(s) and ${usedByCollectors} collector(s). Remove those first.`);
    }
    state.edges = state.edges.filter((e) => e.from_id !== item.id && e.to_id !== item.id);
    state.locations = state.locations.filter((l) => l.id !== item.id);
    return { deleted: true };
  }),
};

// ---------- edges (connections) ----------
function checkEdge(p, ignoreId = null) {
  if (!locationById(p.from_id) || !locationById(p.to_id)) fail(400, 'Both connection endpoints must be existing locations.');
  if (Number(p.from_id) === Number(p.to_id)) fail(400, 'A connection must join two different locations.');
  if (!isPositiveInt(p.time_min)) fail(400, 'time_min must be a positive whole number.');
  if (!['WALK', 'CYCLE', 'TRAIN'].includes(p.mode)) fail(400, 'mode must be WALK, CYCLE or TRAIN.');
  const duplicate = state.edges.some(
    (e) =>
      e.id !== ignoreId &&
      ((e.from_id === Number(p.from_id) && e.to_id === Number(p.to_id)) ||
        (e.from_id === Number(p.to_id) && e.to_id === Number(p.from_id))),
  );
  if (duplicate) fail(409, 'These two locations are already connected.');
}

const edges = {
  list: op(() => state.edges),
  create: op((p) => {
    checkEdge(p);
    const item = { id: nextId(state.edges), from_id: Number(p.from_id), to_id: Number(p.to_id), time_min: Number(p.time_min), mode: p.mode, blocked: Boolean(p.blocked) };
    state.edges.push(item);
    return item;
  }),
  update: op((id, p) => {
    const item = findOrFail(state.edges, id, 'Connection');
    const merged = { ...item, ...p };
    checkEdge(merged, item.id);
    Object.assign(item, {
      from_id: Number(merged.from_id),
      to_id: Number(merged.to_id),
      time_min: Number(merged.time_min),
      mode: merged.mode,
      blocked: Boolean(merged.blocked),
    });
    return item;
  }),
  remove: op((id) => {
    findOrFail(state.edges, id, 'Connection');
    state.edges = state.edges.filter((e) => e.id !== Number(id));
    return { deleted: true };
  }),
};

// ---------- collectors ----------
function checkCollector(p) {
  if (!p.name || !String(p.name).trim()) fail(400, 'Collector name is required.');
  if (!isPositiveInt(p.capacity)) fail(400, 'Capacity must be a positive whole number.');
  if (!locationById(p.start_location_id)) fail(400, 'Starting location does not exist.');
}

const collectors = {
  list: op(() => state.collectors),
  create: op((p) => {
    checkCollector(p);
    const item = { id: nextId(state.collectors), name: String(p.name).trim(), capacity: Number(p.capacity), start_location_id: Number(p.start_location_id) };
    state.collectors.push(item);
    return item;
  }),
  update: op((id, p) => {
    const item = findOrFail(state.collectors, id, 'Collector');
    const merged = { ...item, ...p };
    checkCollector(merged);
    Object.assign(item, { name: String(merged.name).trim(), capacity: Number(merged.capacity), start_location_id: Number(merged.start_location_id) });
    return item;
  }),
  remove: op((id) => {
    findOrFail(state.collectors, id, 'Collector');
    state.collectors = state.collectors.filter((c) => c.id !== Number(id));
    return { deleted: true };
  }),
};

// ---------- tiffins ----------
function checkTiffin(p) {
  const pickup = locationById(p.pickup_id);
  const dest = locationById(p.dest_id);
  if (!pickup || pickup.type !== 'HOME') fail(400, 'pickup_id must be an existing HOME location.');
  if (!dest || dest.type !== 'OFFICE') fail(400, 'dest_id must be an existing OFFICE location.');
  if (!isPositiveInt(p.deadline_min)) fail(400, 'deadline_min must be a positive whole number.');
}

const tiffins = {
  list: op(() => state.tiffins),
  create: op((p) => {
    checkTiffin(p);
    const item = { id: nextId(state.tiffins), pickup_id: Number(p.pickup_id), dest_id: Number(p.dest_id), deadline_min: Number(p.deadline_min), status: 'PENDING' };
    state.tiffins.push(item);
    return item;
  }),
  update: op((id, p) => {
    const item = findOrFail(state.tiffins, id, 'Tiffin');
    const merged = { ...item, ...p };
    checkTiffin(merged);
    Object.assign(item, {
      pickup_id: Number(merged.pickup_id),
      dest_id: Number(merged.dest_id),
      deadline_min: Number(merged.deadline_min),
      ...(merged.collector_id !== undefined ? { collector_id: merged.collector_id == null ? null : Number(merged.collector_id) } : {}),
      ...(merged.status !== undefined ? { status: merged.status } : {}),
    });
    return item;
  }),
  remove: op((id) => {
    findOrFail(state.tiffins, id, 'Tiffin');
    state.tiffins = state.tiffins.filter((t) => t.id !== Number(id));
    return { deleted: true };
  }),
};

// ---------- optimise / runs ----------
const optimize = op(() => {
  if (!state.locations.length) fail(400, 'Add locations before optimising.');
  if (!state.tiffins.length) fail(400, 'Add at least one tiffin order before optimising.');
  if (!state.collectors.length) fail(400, 'Add at least one collector before optimising.');
  return fail(
    501,
    'Route optimisation is not available yet because the backend is not connected.',
  );
});

// Without an optimiser there are no runs to list.
const runs = {
  list: op(() => []),
  get: op((id) => fail(404, `Run ${id} was not found.`)),
  latest: op(() => null),
};

export const mockDb = { locations, edges, collectors, tiffins, runs, optimize };
