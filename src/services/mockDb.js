// In-memory "fake backend" used ONLY in mock mode (VITE_USE_MOCK=true).
//
// It stands in for the Express + Supabase backend so the UI can be demonstrated on its own.
// It performs plain CRUD and basic validation. It deliberately does NOT implement any
// routing algorithm, so route optimisation is only available with the real backend.
//
// State is saved to localStorage so a page refresh keeps what you entered.

import { ApiError } from './api.js';
import { isGreaterMumbaiLocation, OUTSIDE_GREATER_MUMBAI_MESSAGE } from '../../shared/greaterMumbaiServiceArea.js';

const STORAGE_KEY = 'tiffin-trail-mock-db-v2';
const LATENCY_MS = 250;

const emptyState = () => ({ locations: [], edges: [], tiffins: [], collectors: [], submissions: [], statusEvents: [] });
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
  const hasLatitude = p.latitude != null && p.latitude !== '';
  const hasLongitude = p.longitude != null && p.longitude !== '';
  if (hasLatitude !== hasLongitude) fail(400, 'Enter both latitude and longitude, or leave both empty.');
  if (hasLatitude && (!Number.isFinite(Number(p.latitude)) || Number(p.latitude) < -90 || Number(p.latitude) > 90)) fail(400, 'Latitude must be between -90 and 90.');
  if (hasLongitude && (!Number.isFinite(Number(p.longitude)) || Number(p.longitude) < -180 || Number(p.longitude) > 180)) fail(400, 'Longitude must be between -180 and 180.');
}

function createLocationRecord(p) {
  checkLocation(p);
  const item = {
    id: nextId(state.locations),
    name: String(p.name).trim(),
    type: p.type,
    x: Number(p.x),
    y: Number(p.y),
    address: p.address ? String(p.address).trim() : '',
    latitude: p.latitude == null || p.latitude === '' ? null : Number(p.latitude),
    longitude: p.longitude == null || p.longitude === '' ? null : Number(p.longitude),
  };
  state.locations.push(item);
  return item;
}

const locations = {
  list: op(() => state.locations),
  create: op(createLocationRecord),
  createCustomerAddress: op((payload) => {
    if (!['HOME', 'OFFICE'].includes(payload.location_type)) fail(400, 'Customer addresses must be a home or office.');
    const name = String(payload.name ?? '').trim();
    const address = String(payload.address ?? '').trim();
    if (!name || !address) fail(400, 'Enter a name and address.');
    if (!isGreaterMumbaiLocation(payload)) fail(400, OUTSIDE_GREATER_MUMBAI_MESSAGE);
    const duplicate = state.locations.some((location) => location.type === payload.location_type
      && location.name.toLowerCase() === name.toLowerCase());
    if (duplicate) fail(409, 'A location with this name and type already exists.');
    const latitude = Number(payload.latitude);
    const longitude = Number(payload.longitude);
    const x = Math.max(20, Math.min(880, Math.round(20 + (longitude - 72.6) * 1433.333)));
    const y = Math.max(20, Math.min(540, Math.round(20 + (19.35 - latitude) * 866.667)));
    return createLocationRecord({
      name,
      type: payload.location_type,
      address,
      latitude,
      longitude,
      x,
      y,
    });
  }),
  update: op((id, p) => {
    const item = findOrFail(state.locations, id, 'Location');
    checkLocation({ ...item, ...p });
    Object.assign(item, {
      name: String(p.name ?? item.name).trim(),
      type: p.type ?? item.type,
      x: Number(p.x ?? item.x),
      y: Number(p.y ?? item.y),
      address: p.address === undefined ? item.address ?? '' : String(p.address ?? '').trim(),
      latitude: p.latitude === undefined ? item.latitude ?? null : p.latitude === null || p.latitude === '' ? null : Number(p.latitude),
      longitude: p.longitude === undefined ? item.longitude ?? null : p.longitude === null || p.longitude === '' ? null : Number(p.longitude),
    });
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
  if (!['ACTIVE', 'INACTIVE'].includes(p.status ?? 'ACTIVE')) fail(400, 'Choose ACTIVE or INACTIVE.');
  if (!locationById(p.start_location_id)) fail(400, 'Starting location does not exist.');
}

const collectors = {
  list: op(() => state.collectors),
  create: op((p) => {
    checkCollector(p);
    const item = { id: nextId(state.collectors), name: String(p.name).trim(), capacity: Number(p.capacity), start_location_id: Number(p.start_location_id), status: p.status ?? 'ACTIVE' };
    state.collectors.push(item);
    return item;
  }),
  update: op((id, p) => {
    const item = findOrFail(state.collectors, id, 'Collector');
    const merged = { ...item, ...p };
    checkCollector(merged);
    Object.assign(item, { name: String(merged.name).trim(), capacity: Number(merged.capacity), start_location_id: Number(merged.start_location_id), status: merged.status ?? 'ACTIVE' });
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
  events: op((id) => state.statusEvents.filter((event) => event.tiffin_order_id === Number(id))),
  create: op((p) => {
    checkTiffin(p);
    const item = { id: nextId(state.tiffins), pickup_id: Number(p.pickup_id), dest_id: Number(p.dest_id), deadline_min: Number(p.deadline_min), status: 'PENDING' };
    state.tiffins.push(item);
    state.statusEvents.push({ tiffin_order_id: item.id, from_status: null, to_status: 'PENDING', changed_at: new Date().toISOString() });
    return item;
  }),
  update: op((id, p) => {
    const item = findOrFail(state.tiffins, id, 'Tiffin');
    const merged = { ...item, ...p };
    checkTiffin(merged);
    const nextStatus = merged.status ?? item.status;
    const nextCollectorId = merged.collector_id === undefined ? item.collector_id : merged.collector_id == null ? null : Number(merged.collector_id);
    if (!['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(nextStatus)) fail(400, 'Unknown tiffin order status.');
    if (['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(nextStatus)) {
      if (!nextCollectorId) fail(400, 'An assigned or in-progress order must have a collector.');
      const collector = findOrFail(state.collectors, nextCollectorId, 'Collector');
      if (collector.status !== 'ACTIVE' && item.collector_id !== nextCollectorId) fail(400, 'Inactive collectors cannot receive new orders.');
      const activeCount = state.tiffins.filter((order) => order.id !== item.id
        && Number(order.collector_id) === nextCollectorId
        && ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(order.status)).length;
      if (activeCount >= Number(collector.capacity)) fail(400, 'Collector capacity would be exceeded.');
    }
    if (nextStatus === 'PENDING' && nextCollectorId) fail(400, 'A pending order cannot be assigned to a collector.');
    if (nextStatus !== item.status) {
      const allowedNext = {
        ASSIGNED: 'PICKED_UP',
        PICKED_UP: 'IN_TRANSIT',
        IN_TRANSIT: 'DELIVERED',
      }[item.status];
      if (nextStatus !== 'PENDING' && nextStatus !== 'ASSIGNED' && nextStatus !== allowedNext) {
        fail(400, 'Collectors must advance assigned orders one delivery step at a time.');
      }
      state.statusEvents.push({
        tiffin_order_id: item.id,
        from_status: item.status,
        to_status: nextStatus,
        changed_at: new Date().toISOString(),
      });
    }
    Object.assign(item, {
      pickup_id: Number(merged.pickup_id),
      dest_id: Number(merged.dest_id),
      deadline_min: Number(merged.deadline_min),
      ...(merged.collector_id !== undefined ? { collector_id: nextCollectorId } : {}),
      ...(merged.status !== undefined ? { status: nextStatus } : {}),
    });
    return item;
  }),
  remove: op((id) => {
    findOrFail(state.tiffins, id, 'Tiffin');
    state.tiffins = state.tiffins.filter((t) => t.id !== Number(id));
    return { deleted: true };
  }),
};

function checkSubmission(payload) {
  const type = payload.submission_type;
  if (!['ADDRESS', 'MISSING_LOCATION', 'INCORRECT_ADDRESS', 'INACCESSIBLE_CONNECTION'].includes(type)) {
    fail(400, 'Choose a valid network report type.');
  }
  if (type === 'ADDRESS' || type === 'MISSING_LOCATION') {
    if (!String(payload.name ?? '').trim() || !String(payload.address ?? '').trim()) fail(400, 'A location name and address are required.');
    if (!['HOME', 'STATION', 'OFFICE'].includes(payload.location_type)) fail(400, 'Choose a valid location type.');
    if (type === 'ADDRESS' && !['HOME', 'OFFICE'].includes(payload.location_type)) fail(400, 'Customer address submissions must be a home or office.');
    if (payload.latitude == null || payload.latitude === '' || payload.longitude == null || payload.longitude === '') {
      fail(400, 'Choose a map location with both latitude and longitude coordinates.');
    }
    const latitude = Number(payload.latitude);
    const longitude = Number(payload.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      fail(400, 'Enter valid latitude and longitude coordinates.');
    }
  }
  if (type === 'INCORRECT_ADDRESS') {
    if (!locationById(payload.location_id) || !String(payload.address ?? '').trim()) fail(400, 'Choose a saved location and enter the corrected address.');
    const hasLatitude = payload.latitude != null && payload.latitude !== '';
    const hasLongitude = payload.longitude != null && payload.longitude !== '';
    if (hasLatitude !== hasLongitude) fail(400, 'Enter both latitude and longitude, or leave both empty.');
    if (hasLatitude && (!Number.isFinite(Number(payload.latitude)) || Number(payload.latitude) < -90 || Number(payload.latitude) > 90
      || !Number.isFinite(Number(payload.longitude)) || Number(payload.longitude) < -180 || Number(payload.longitude) > 180)) {
      fail(400, 'Enter valid latitude and longitude coordinates.');
    }
  }
  if (type === 'INACCESSIBLE_CONNECTION' && !state.edges.some((edge) => edge.id === Number(payload.connection_id))) {
    fail(400, 'Choose a saved connection.');
  }
}

const submissions = {
  list: op(({ submitterId = null } = {}) => (
    submitterId == null ? state.submissions : state.submissions.filter((submission) => submission.submitted_by === submitterId)
  )),
  create: op((payload) => {
    checkSubmission(payload);
    const item = {
      ...payload,
      id: nextId(state.submissions),
      status: 'PENDING',
      submitted_at: new Date().toISOString(),
      reviewed_by: null,
      reviewed_at: null,
    };
    state.submissions.push(item);
    return item;
  }),
  review: op((id, decision, { reviewerId, reviewNote = '' }) => {
    const submission = findOrFail(state.submissions, id, 'Network submission');
    if (submission.status !== 'PENDING') fail(409, 'This submission has already been reviewed.');
    if (!['APPROVED', 'REJECTED'].includes(decision)) fail(400, 'Decision must be APPROVED or REJECTED.');
    let approvedLocationId = null;
    if (decision === 'APPROVED') {
      if (submission.submission_type === 'ADDRESS' || submission.submission_type === 'MISSING_LOCATION') {
        const duplicate = state.locations.some((location) => location.type === submission.location_type
          && location.name.toLowerCase() === submission.name.toLowerCase());
        if (duplicate) fail(409, 'A location with this name and type already exists.');
        const x = Math.max(20, Math.min(880, Math.round(20 + (Number(submission.longitude) - 72.6) * 1433.333)));
        const y = Math.max(20, Math.min(540, Math.round(20 + (19.35 - Number(submission.latitude)) * 866.667)));
        approvedLocationId = nextId(state.locations);
        state.locations.push({
          id: approvedLocationId,
          name: submission.name,
          type: submission.location_type,
          x,
          y,
          address: submission.address,
          latitude: Number(submission.latitude),
          longitude: Number(submission.longitude),
        });
      } else if (submission.submission_type === 'INCORRECT_ADDRESS') {
        const location = findOrFail(state.locations, submission.location_id, 'Location');
        Object.assign(location, {
          address: submission.address,
          latitude: submission.latitude == null ? location.latitude : Number(submission.latitude),
          longitude: submission.longitude == null ? location.longitude : Number(submission.longitude),
        });
        approvedLocationId = location.id;
      } else if (submission.submission_type === 'INACCESSIBLE_CONNECTION') {
        findOrFail(state.edges, submission.connection_id, 'Connection').blocked = true;
      }
    }
    Object.assign(submission, {
      status: decision,
      reviewed_by: reviewerId,
      review_note: String(reviewNote).trim() || null,
      reviewed_at: new Date().toISOString(),
      approved_location_id: approvedLocationId,
    });
    return approvedLocationId;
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

export const mockDb = { locations, edges, collectors, tiffins, submissions, runs, optimize };
