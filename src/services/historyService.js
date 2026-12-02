import { USE_MOCK } from './api';
import { mockDb } from './mockDb';
import { getSupabaseClient, throwIfSupabaseError } from './supabaseClient';

export async function getRuns() {
  if (USE_MOCK) return mockDb.runs.list();
  const { data, error } = await getSupabaseClient()
    .from('route_runs')
    .select('id, created_at, collector_count, tiffin_count, total_time_min')
    .order('created_at', { ascending: false });
  throwIfSupabaseError(error);
  return data.map((run) => ({
    ...run,
    optimized_time: run.total_time_min,
    collector_count: run.collector_count,
    tiffin_count: run.tiffin_count,
  }));
}

export async function getRunDetails(id) {
  if (USE_MOCK) return mockDb.runs.get(id);
  const client = getSupabaseClient();
  const { data: run, error: runError } = await client
    .from('route_runs')
    .select('id, created_at, collector_count, tiffin_count, total_time_min')
    .eq('id', id)
    .single();
  throwIfSupabaseError(runError);

  const { data: details, error: detailError } = await client
    .from('route_run_details')
    .select('*')
    .eq('run_id', id)
    .order('id');
  throwIfSupabaseError(detailError);

  const detailIds = details.map((detail) => detail.id);
  if (!detailIds.length) {
    return {
      run_id: run.id,
      created_at: run.created_at,
      summary: { optimized_time: run.total_time_min, collectors_used: run.collector_count, tiffins_assigned: run.tiffin_count },
      routes: [],
      warnings: [],
    };
  }

  const [stopsResult, warningsResult] = await Promise.all([
    client.from('route_run_stops').select('*').in('route_detail_id', detailIds).order('stop_order'),
    client.from('route_run_warnings').select('*').in('route_detail_id', detailIds),
  ]);
  throwIfSupabaseError(stopsResult.error);
  throwIfSupabaseError(warningsResult.error);
  const stops = stopsResult.data ?? [];
  const stopIds = stops.map((stop) => stop.id);
  let links = [];
  if (stopIds.length) {
    const { data, error } = await client.from('route_run_stop_orders').select('*').in('route_stop_id', stopIds);
    throwIfSupabaseError(error);
    links = data ?? [];
  }
  const ordersByStop = new Map();
  for (const link of links) {
    const ids = ordersByStop.get(link.route_stop_id) ?? [];
    ids.push(link.tiffin_order_id);
    ordersByStop.set(link.route_stop_id, ids);
  }
  const detailsById = new Map(details.map((detail) => [detail.id, detail]));
  const routes = details.map((detail) => {
    const routeStops = stops.filter((stop) => stop.route_detail_id === detail.id).map((stop) => ({
      stop_order: stop.stop_order,
      location_id: stop.location_id,
      arrival_min: stop.arrival_min,
      action: stop.action,
      tiffin_ids: ordersByStop.get(stop.id) ?? [],
    }));
    return {
      collector_id: detail.collector_id,
      collector_name: detail.collector_name,
      start_location_id: detail.start_location_id,
      tiffin_ids: [...new Set(routeStops.flatMap((stop) => stop.tiffin_ids))],
      tiffin_count: detail.tiffin_count,
      total_time: detail.total_time_min,
      path_location_ids: routeStops.map((stop) => stop.location_id),
      stops: routeStops,
    };
  });
  const warnings = warningsResult.data.map((warning) => ({
    tiffin_id: warning.tiffin_order_id,
    collector_id: detailsById.get(warning.route_detail_id)?.collector_id,
    dest_id: warning.dest_id,
    arrival_min: warning.arrival_min,
    deadline_min: warning.deadline_min,
    delay_min: warning.delay_min,
  }));
  return {
    run_id: run.id,
    created_at: run.created_at,
    summary: { optimized_time: run.total_time_min, collectors_used: run.collector_count, tiffins_assigned: run.tiffin_count },
    routes,
    warnings,
  };
}
