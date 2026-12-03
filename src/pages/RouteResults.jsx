import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import useLocationLookup from '../hooks/useLocationLookup';
import PageLayout from '../components/layout/PageLayout';
import Button from '../components/common/Button';
import Banner from '../components/common/Banner';
import EmptyState from '../components/common/EmptyState';
import LoadingState from '../components/common/LoadingState';
import StatCard from '../components/common/StatCard';
import CollectorRouteCard from '../components/results/CollectorRouteCard';
import RoutePlanEditor from '../components/results/RoutePlanEditor';
import DeadlineWarnings from '../components/results/DeadlineWarnings';
import RouteMap from '../components/map/RouteMap';
import { optimizeRoutes } from '../services/optimizationService';
import { formatDateTime, formatMinutes } from '../utils/format';
import { collectorColor } from '../utils/collectors';
import { useLanguage } from '../context/LanguageContext';

export default function RouteResults() {
  const { language, t } = useLanguage();
  const { locations, edges, tiffins, collectors, latestResult, setLatestResult, refresh } = useAppData();
  const { showToast } = useToast();
  const { locationName } = useLocationLookup();

  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [selectedCollectorId, setSelectedCollectorId] = useState(null);
  const [plans, setPlans] = useState({});

  // Which required data is still missing? Shown before the optimiser is called.
  const missing = [];
  if (!locations.length) missing.push('Locations');
  if (!tiffins.length) missing.push('Tiffin orders');
  if (!collectors.length) missing.push('Collectors');
  const assignedOrders = useMemo(() => tiffins.filter((order) => order.status === 'ASSIGNED' && order.collector_id != null), [tiffins]);
  const plannedEvents = new Set(Object.entries(plans).flatMap(([collectorId, stops]) => stops.map((stop) => `${collectorId}:${stop.orderId}:${stop.action}`)));
  const incompleteCount = assignedOrders.reduce((count, order) => count + ['PICKUP', 'DROP'].filter((action) => !plannedEvents.has(`${order.collector_id}:${order.id}:${action}`)).length, 0);
  const routeAssignments = useMemo(() => collectors.flatMap((collector) => {
    const plannedStops = (plans[collector.id] ?? []).filter((stop) => assignedOrders.some((order) => order.id === stop.orderId && order.collector_id === collector.id));
    const ids = [...new Set(plannedStops.map((stop) => stop.orderId))];
    if (!plannedStops.length) return [];
    const stops = [{ sequence: 0, location_id: collector.start_location_id, action: 'START', tiffin_order_ids: [] }];
    for (const stop of plannedStops) {
      const order = assignedOrders.find((item) => item.id === stop.orderId);
      stops.push({
        sequence: stops.length,
        location_id: stop.action === 'PICKUP' ? order.pickup_id : order.dest_id,
        action: stop.action,
        tiffin_order_ids: [stop.orderId],
      });
    }
    return [{ collector_id: collector.id, tiffin_order_ids: ids, stops }];
  }), [collectors, plans, assignedOrders]);

  const handleOptimize = async () => {
    setError('');
    if (missing.length) {
      setError(t('Add {missing} before optimising.', { missing: missing.map((item) => t(item)).join(', ') }));
      return;
    }
    if (!routeAssignments.length) {
      setError(t('Assign at least one tiffin order, then set its route order below.'));
      return;
    }
    if (incompleteCount) {
      setError(t('Add the pickup and drop stop for all {count} assigned tiffin stop(s) before optimising.', { count: incompleteCount }));
      return;
    }
    setRunning(true);
    try {
      const result = await optimizeRoutes(routeAssignments);
      setLatestResult(result);
      setSelectedCollectorId(result.routes[0]?.collector_id ?? null);
      await refresh('tiffins');
      showToast(t('Optimisation complete (run #{id}).', { id: result.run_id }));
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const optimizeButton = (
    <Button icon="play" onClick={handleOptimize} loading={running}>
      {running ? 'Optimising…' : 'Optimise Routes'}
    </Button>
  );

  const result = latestResult;
  const routes = result?.routes ?? [];
  const selectedRoute = routes.find((r) => r.collector_id === selectedCollectorId) ?? routes[0] ?? null;

  return (
    <PageLayout
      title="Route Results"
      description="Dijkstra routes follow the admin's ordered pickup and delivery stops, with travel times and deadline warnings."
      actions={optimizeButton}
    >
      {error && (
        <Banner tone="error" title="Could not optimise">
          {error}
        </Banner>
      )}

      {running && <LoadingState message="Planning routes…" variant="results" />}

      <RoutePlanEditor collectors={collectors} tiffins={tiffins} locations={locations} plans={plans} onPlansChange={setPlans} />

      {!running && !result && (
        <section className="card">
          <EmptyState icon="route" title="No optimisation results yet" message="Set up your locations, tiffin orders and collectors, then click Optimise Routes.">
            <ul className="checklist">
              <li className={locations.length ? 'is-done' : ''}>
                <Link to="/map-setup">{t('Locations')}</Link> — {locations.length} {t('added')}
              </li>
              <li className={tiffins.length ? 'is-done' : ''}>
                <Link to="/tiffin-orders">{t('Tiffin orders')}</Link> — {tiffins.length} {t('added')}
              </li>
              <li className={collectors.length ? 'is-done' : ''}>
                <Link to="/collectors">{t('Collectors')}</Link> — {collectors.length} {t('added')}
              </li>
            </ul>
            {optimizeButton}
          </EmptyState>
        </section>
      )}

      {!running && result && (
        <>
          <div className="run-meta">
            <span>{t('Run')} #{result.run_id} · {formatDateTime(result.created_at, language)}</span>
          </div>

          <div className="grid grid--6">
            <StatCard label={t('Total travel time')} value={formatMinutes(result.summary.optimized_time, language)} tone="navy" />
            <StatCard label={t('Collectors')} value={result.summary.collectors_used} tone="plain" />
            <StatCard label={t('Tiffins assigned')} value={result.summary.tiffins_assigned} tone="plain" />
            <StatCard label={t('Deadline warnings')} value={result.warnings.length} tone={result.warnings.length ? 'teal' : 'plain'} />
          </div>

          {routes.length > 0 ? (
            <div className="grid grid--routes">
              <div className="stack">
                <h2 className="section-title">{t('Collector routes')}</h2>
                {routes.map((route) => (
                  <CollectorRouteCard
                    key={route.collector_id}
                    route={route}
                    edges={edges}
                    selected={selectedRoute?.collector_id === route.collector_id}
                    onSelect={() => setSelectedCollectorId(route.collector_id)}
                    locationName={locationName}
                    warnings={result.warnings.filter((w) => w.collector_id === route.collector_id)}
                  />
                ))}
              </div>

              <section className="card card--sticky">
                <div className="card__header">
                  <h2>{t('Route map')}</h2>
                  <span className="muted">{selectedRoute?.collector_name}</span>
                </div>
                <div className="chips" role="group" aria-label={t('Choose collector')}>
                  {routes.map((route) => (
                    <button
                      key={route.collector_id}
                      type="button"
                      className={`chip chip--collector ${selectedRoute?.collector_id === route.collector_id ? 'is-active' : ''}`}
                      style={{ '--collector-color': collectorColor(route.collector_id) }}
                      aria-pressed={selectedRoute?.collector_id === route.collector_id}
                      onClick={() => setSelectedCollectorId(route.collector_id)}
                    >
                      <i className="chip__dot" aria-hidden="true" />
                      {route.collector_name}
                    </button>
                  ))}
                </div>
                <RouteMap locations={locations} edges={edges} collectors={collectors} route={selectedRoute} />
              </section>
            </div>
          ) : (
            <EmptyState icon="route" title="No route detail" message="This run did not include per-collector routes." />
          )}

          <DeadlineWarnings warnings={result.warnings} locationName={locationName} />
        </>
      )}
    </PageLayout>
  );
}
