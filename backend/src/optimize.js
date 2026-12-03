import { dijkstra } from './routeAlgorithm.js';
import { HttpError } from './errors.js';
import { isGreaterMumbaiLocation, segmentStaysWithinGreaterMumbai } from '../../shared/greaterMumbaiServiceArea.js';

const int = (value) => Number.isInteger(Number(value)) && Number(value) > 0;
const uniqueIntegers = (values) => Array.isArray(values) && values.every(int) && new Set(values.map(Number)).size === values.length;

function invalid(message) { throw new HttpError(422, message); }

function normalizeStops(rawStops) {
  if (!Array.isArray(rawStops) || rawStops.length < 2) invalid('Each collector needs a START stop and at least one pickup/drop stop.');
  if (!rawStops.every((stop) => stop && typeof stop === 'object' && !Array.isArray(stop))) invalid('Every route stop must be an object.');
  const stops = [...rawStops].sort((a, b) => Number(a.sequence) - Number(b.sequence));
  stops.forEach((stop, index) => {
    if (Number(stop.sequence) !== index) invalid('Stop sequence must be unique, contiguous, and start at zero.');
    if (!int(stop.location_id)) invalid('Each route stop requires a valid location_id.');
    if (!['START', 'PICKUP', 'DROP'].includes(stop.action)) invalid('Route stop action must be START, PICKUP, or DROP.');
    if (stop.action === 'START' && index !== 0) invalid('START must be the first stop only.');
    if (index === 0 && stop.action !== 'START') invalid('The first stop must be START.');
    if (!Array.isArray(stop.tiffin_order_ids ?? [])) invalid('tiffin_order_ids must be an array.');
    if (!(stop.tiffin_order_ids ?? []).every(int)) invalid('tiffin_order_ids must contain positive integer IDs.');
    stop.tiffin_order_ids = [...new Set((stop.tiffin_order_ids ?? []).map(Number))];
  });
  if (stops[0].tiffin_order_ids.length) invalid('START cannot refer to tiffin orders.');
  return stops;
}

function validateOrderStops(stops, orderRows, assignedIds, locations) {
  const orderById = new Map(orderRows.map((order) => [Number(order.id), order]));
  const locationById = new Map(locations.map((location) => [Number(location.id), location]));
  const events = new Map();
  for (let stopIndex = 1; stopIndex < stops.length; stopIndex += 1) {
    const stop = stops[stopIndex];
    if (stop.action === 'START' || !stop.tiffin_order_ids.length) invalid('Every PICKUP or DROP stop must name its tiffin orders.');
    for (const orderId of stop.tiffin_order_ids) {
      const order = orderById.get(orderId);
      if (!order || !assignedIds.has(orderId)) invalid(`Tiffin order ${orderId} is not assigned to this collector.`);
      const expectedLocation = stop.action === 'PICKUP' ? Number(order.pickup_id) : Number(order.dest_id);
      if (expectedLocation !== Number(stop.location_id)) invalid(`${stop.action} stop location does not match tiffin order ${orderId}.`);
      const location = locationById.get(expectedLocation);
      if (location?.type !== (stop.action === 'PICKUP' ? 'HOME' : 'OFFICE')) invalid(`Tiffin order ${orderId} references an invalid ${stop.action.toLowerCase()} location type.`);
      const row = events.get(orderId) ?? {};
      if (row[stop.action.toLowerCase()] !== undefined) invalid(`Tiffin order ${orderId} has a duplicate ${stop.action.toLowerCase()} stop.`);
      row[stop.action.toLowerCase()] = stopIndex;
      events.set(orderId, row);
    }
  }

  if (events.size !== assignedIds.size) invalid('Every assigned order must have exactly one pickup and one drop stop.');
  for (const id of assignedIds) {
    const event = events.get(id);
    if (!event || event.pickup === undefined || event.drop === undefined || event.pickup >= event.drop) {
      invalid(`Tiffin order ${id} needs a pickup stop before its drop stop.`);
    }
  }
}

function expandCollectorRoute(collector, stops, locations, connections, orderRows) {
  const locationMap = new Map(locations.map((location) => [Number(location.id), location]));
  if (Number(stops[0].location_id) !== Number(collector.start_location_id)) {
    invalid(`Collector ${collector.id} route must start at the collector's configured start location.`);
  }

  const expanded = [{
    stop_order: 0,
    location_id: Number(stops[0].location_id),
    arrival_min: 0,
    action: 'START',
    tiffin_ids: [],
  }];
  let elapsed = 0;
  let priorLocation = Number(stops[0].location_id);

  for (const stop of stops.slice(1)) {
    const nextLocation = Number(stop.location_id);
    const segment = dijkstra(locations, connections, priorLocation, nextLocation);
    if (!segment) invalid(`No unblocked route connects ${locationMap.get(priorLocation)?.name ?? priorLocation} to ${locationMap.get(nextLocation)?.name ?? nextLocation}.`);
    elapsed += segment.timeMin;
    for (const viaId of segment.locationIds.slice(1, -1)) {
      expanded.push({ stop_order: expanded.length, location_id: viaId, arrival_min: elapsed - segment.timeMin + distanceBetween(connections, segment.locationIds, priorLocation, viaId), action: 'VIA', tiffin_ids: [] });
    }
    expanded.push({
      stop_order: expanded.length,
      location_id: nextLocation,
      arrival_min: elapsed,
      action: stop.action,
      tiffin_ids: stop.tiffin_order_ids,
    });
    priorLocation = nextLocation;
  }

  const orderMap = new Map(orderRows.map((order) => [Number(order.id), order]));
  const warnings = [];
  for (const stop of expanded) {
    if (stop.action !== 'DROP') continue;
    for (const id of stop.tiffin_ids) {
      const order = orderMap.get(Number(id));
      if (stop.arrival_min > Number(order.deadline_min)) {
        warnings.push({
          tiffin_id: Number(id), collector_id: Number(collector.id), dest_id: Number(order.dest_id),
          arrival_min: stop.arrival_min, deadline_min: Number(order.deadline_min),
          delay_min: stop.arrival_min - Number(order.deadline_min),
        });
      }
    }
  }
  return { expanded, warnings, elapsed };
}

function distanceBetween(connections, path, start, destination) {
  let elapsed = 0;
  for (let index = 1; index < path.length; index += 1) {
    const a = Number(path[index - 1]);
    const b = Number(path[index]);
    const edge = connections.find((connection) => !connection.blocked &&
      ((Number(connection.from_id) === a && Number(connection.to_id) === b) || (Number(connection.from_id) === b && Number(connection.to_id) === a)));
    if (!edge) throw new Error('Dijkstra path references a missing connection.');
    elapsed += Number(edge.time_min);
    if (b === Number(destination)) return elapsed;
  }
  return elapsed;
}

export async function calculateAndPersistRun({ supabase, assignments }) {
  if (!Array.isArray(assignments) || assignments.length === 0) invalid('Provide at least one collector assignment.');
  if (!assignments.every((assignment) => assignment && typeof assignment === 'object' && !Array.isArray(assignment))) invalid('Every collector assignment must be an object.');
  const collectorIds = assignments.map((assignment) => Number(assignment.collector_id));
  if (!collectorIds.every(int) || new Set(collectorIds).size !== collectorIds.length) invalid('Collector IDs must be valid and unique.');

  const assignedOrderIds = assignments.flatMap((assignment) => assignment.tiffin_order_ids ?? []).map(Number);
  if (!uniqueIntegers(assignedOrderIds)) invalid('Tiffin order IDs must be positive integers and assigned only once.');
  for (const assignment of assignments) {
    if (!uniqueIntegers(assignment.tiffin_order_ids)) invalid('Each collector needs unique positive tiffin_order_ids.');
    assignment.normalizedStops = normalizeStops(assignment.stops);
  }

  const [locationsResult, connectionsResult, collectorsResult, ordersResult] = await Promise.all([
    supabase.from('locations').select('id, name, type, latitude, longitude'),
    supabase.from('connections').select('id, from_id, to_id, time_min, blocked'),
    supabase.from('collectors').select('id, name, capacity, start_location_id, status').in('id', collectorIds),
    supabase.from('tiffin_orders').select('id, pickup_id, dest_id, collector_id, deadline_min, status').in('id', assignedOrderIds),
  ]);
  for (const result of [locationsResult, connectionsResult, collectorsResult, ordersResult]) {
    if (result.error) throw new HttpError(400, `Could not load route inputs: ${result.error.message}`);
  }
  const allLocations = locationsResult.data ?? [];
  const locationByIdAll = new Map(allLocations.map((location) => [Number(location.id), location]));
  const locations = allLocations.filter(isGreaterMumbaiLocation);
  const validLocationIds = new Set(locations.map((location) => Number(location.id)));
  const connections = (connectionsResult.data ?? []).filter((connection) => {
    const from = locationByIdAll.get(Number(connection.from_id));
    const to = locationByIdAll.get(Number(connection.to_id));
    return validLocationIds.has(Number(connection.from_id)) && validLocationIds.has(Number(connection.to_id))
      && segmentStaysWithinGreaterMumbai([Number(from.longitude), Number(from.latitude)], [Number(to.longitude), Number(to.latitude)]);
  });
  const collectorById = new Map((collectorsResult.data ?? []).map((row) => [Number(row.id), row]));
  const orders = ordersResult.data ?? [];
  if (collectorById.size !== collectorIds.length) invalid('One or more collectors do not exist.');
  if (orders.length !== assignedOrderIds.length) invalid('One or more tiffin orders do not exist or are not visible to this admin.');
  const requiredLocationIds = new Set([
    ...collectorIds.map((id) => Number(collectorById.get(id)?.start_location_id)),
    ...orders.flatMap((order) => [Number(order.pickup_id), Number(order.dest_id)]),
    ...assignments.flatMap((assignment) => assignment.normalizedStops.map((stop) => Number(stop.location_id))),
  ]);
  for (const locationId of requiredLocationIds) {
    if (!validLocationIds.has(locationId)) {
      const location = locationByIdAll.get(locationId);
      invalid(`${location?.name ?? `Location ${locationId}`} has no valid coordinates inside Greater Mumbai and cannot be used for route planning.`);
    }
  }

  const orderById = new Map(orders.map((order) => [Number(order.id), order]));
  const routePlans = [];
  const warnings = [];
  let optimizedTime = 0;
  let startedAt = new Date().toISOString();

  for (const assignment of assignments) {
    const collector = collectorById.get(Number(assignment.collector_id));
    if (collector.status !== 'ACTIVE') invalid(`Collector ${collector.name} is inactive and cannot be assigned a route.`);
    const tiffinIds = assignment.tiffin_order_ids.map(Number);
    if (!tiffinIds.length) invalid(`Collector ${collector.id} has no assigned tiffin orders.`);
    if (tiffinIds.length > Number(collector.capacity)) invalid(`Collector ${collector.name} exceeds carrying capacity.`);
    const orderRows = tiffinIds.map((id) => orderById.get(id));
    for (const order of orderRows) {
      if (Number(order.collector_id) !== Number(collector.id) || order.status !== 'ASSIGNED') {
        invalid(`Tiffin order ${order.id} must be assigned to collector ${collector.id} with status ASSIGNED.`);
      }
    }
    const stops = assignment.normalizedStops;
    validateOrderStops(stops, orderRows, new Set(tiffinIds), locations);
    const route = expandCollectorRoute(collector, stops, locations, connections, orderRows);
    optimizedTime += route.elapsed;
    warnings.push(...route.warnings);
    routePlans.push({
      collector_id: Number(collector.id),
      collector_name: collector.name,
      start_location_id: Number(collector.start_location_id),
      tiffin_ids: tiffinIds,
      tiffin_count: tiffinIds.length,
      total_time: route.elapsed,
      path_location_ids: route.expanded.map((stop) => stop.location_id),
      stops: route.expanded,
    });
  }

  const summary = {
    optimized_time: optimizedTime,
    collectors_used: routePlans.length,
    tiffins_assigned: assignedOrderIds.length,
  };
  const { data: runId, error: persistError } = await supabase.rpc('persist_route_run', {
    p_started_at: startedAt,
    p_summary: summary,
    p_routes: routePlans,
    p_warnings: warnings,
  });
  if (persistError) throw new HttpError(400, `Could not persist successful route run: ${persistError.message}`);
  const { data: run } = await supabase
    .from('route_runs')
    .select('created_at')
    .eq('id', runId)
    .single();

  return {
    run_id: runId,
    created_at: run?.created_at ?? startedAt,
    summary,
    routes: routePlans,
    warnings,
  };
}
