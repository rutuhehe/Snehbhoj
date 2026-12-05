import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PageLayout from '../components/layout/PageLayout';
import EmptyState from '../components/common/EmptyState';
import Button from '../components/common/Button';
import Icon from '../components/common/Icon';
import LeafletMap from '../components/map/LeafletMapLoader';
import NetworkSubmissions from '../components/map/NetworkSubmissions';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { useLanguage } from '../context/LanguageContext';
import { formatMinutes } from '../utils/format';
import { getOrsRoadRoute, optimizePendingTiffinRoute } from '../services/orsService';
import { isGreaterMumbaiLocation } from '../../shared/greaterMumbaiServiceArea.js';

function coordinateIssues(location, t) {
  const issues = [];
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  if (location.latitude == null || location.latitude === '') issues.push(t('Latitude missing'));
  else if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) issues.push(t('Latitude invalid'));
  if (location.longitude == null || location.longitude === '') issues.push(t('Longitude missing'));
  else if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) issues.push(t('Longitude invalid'));
  else if (Number.isFinite(latitude) && Number.isFinite(longitude) && !isGreaterMumbaiLocation(location)) issues.push(t('Outside Greater Mumbai'));
  return issues.join(', ');
}

export default function Maps() {
  const { t, language } = useLanguage();
  const { roles } = useAuth();
  const { locations, edges, collectors, tiffins, status, loadError, retryLoad } = useAppData();
  const [selectedLocationId, setSelectedLocationId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [visibleTypes, setVisibleTypes] = useState(() => new Set(['HOME', 'OFFICE', 'STATION']));
  const [routeRequest, setRouteRequest] = useState({ status: 'idle', error: '', result: null });
  const routeRequestController = useRef(null);
  const isAdmin = roles.includes('ADMIN');
  const isCollector = roles.includes('COLLECTOR');
  const geocodedLocations = useMemo(() => locations.filter(isGreaterMumbaiLocation), [locations]);
  const missingCoordinates = useMemo(() => locations.filter((location) => !geocodedLocations.includes(location)), [locations, geocodedLocations]);
  const selectedLocation = geocodedLocations.find((location) => Number(location.id) === Number(selectedLocationId));
  const visibleLocationIds = useMemo(() => new Set(geocodedLocations
    .filter((location) => visibleTypes.has(location.type))
    .map((location) => Number(location.id))), [geocodedLocations, visibleTypes]);
  const mapTypes = [
    { key: 'HOME', translation: 'maps.type.pickup', style: 'pickup' },
    { key: 'OFFICE', translation: 'maps.type.delivery', style: 'delivery' },
    { key: 'STATION', translation: 'maps.type.sorting', style: 'sorting' },
  ];
  const counts = {
    home: geocodedLocations.filter((location) => location.type === 'HOME').length,
    office: geocodedLocations.filter((location) => location.type === 'OFFICE').length,
    station: geocodedLocations.filter((location) => location.type === 'STATION').length,
  };

  useEffect(() => () => routeRequestController.current?.abort(), []);

  // Pending orders/locations changed: the previous optimized route no longer reflects them.
  useEffect(() => {
    routeRequestController.current?.abort();
    setRouteRequest((current) => (current.status === 'idle' ? current : { status: 'idle', error: '', result: null }));
  }, [tiffins, locations]);

  // Saved locations that no pending order uses are not part of the optimized route.
  const unroutedLocationCount = useMemo(() => {
    const used = new Set((tiffins ?? []).filter((tiffin) => tiffin.status === 'PENDING')
      .flatMap((tiffin) => [Number(tiffin.pickup_id), Number(tiffin.dest_id)]));
    return geocodedLocations.filter((location) => location.type !== 'STATION' && !used.has(Number(location.id))).length;
  }, [tiffins, geocodedLocations]);

  const optimizeRoute = async () => {
    routeRequestController.current?.abort();
    const controller = new AbortController();
    routeRequestController.current = controller;
    setRouteRequest({ status: 'loading', error: '', result: null });
    try {
      // Start at the selected location, otherwise at the first collector's start (hub).
      const hubLocationId = selectedLocationId
        ?? collectors.find((collector) => collector.start_location_id != null)?.start_location_id
        ?? null;
      const optimized = await optimizePendingTiffinRoute(tiffins, locations, hubLocationId, {
        signal: controller.signal,
      });
      const roadGeometry = await getOrsRoadRoute(optimized.pathLocationIds, locations, {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setRouteRequest({
          status: 'ready',
          error: '',
          result: {
            ...optimized,
            distanceMeters: roadGeometry.distanceMeters,
            durationSeconds: roadGeometry.durationSeconds,
            roadGeometry,
          },
        });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setRouteRequest({ status: 'error', error: error.message || String(error), result: null });
      }
    }
  };

  return (
    <PageLayout
      title="maps.page.title"
      description="maps.page.subtitle"
      actions={isAdmin && <div className="maps-page__actions">
        <Link className="maps-text-link" to="/map-setup">{t('maps.manage_network')}</Link>
        <Link className="maps-primary-link" to="/route-results">{t('maps.view_routes')} <Icon name="arrow" size={16} /></Link>
      </div>}
    >
      <div className="maps-page">
        {loadError && <div className="snehbhoj-map__error" role="alert">
          <strong>{t('Could not load saved map data')}</strong><span>{loadError}</span>
          <Button variant="secondary" onClick={retryLoad}>{t('Retry')}</Button>
        </div>}
        <div className="maps-notice" role="note">
          <Icon name="info" size={18} />
          <p>{t('This map displays saved Snehbhoj locations only. OpenStreetMap provides the base map; pending deliveries are optimized with OpenRouteService shortest-path routing.')}</p>
        </div>
        {!isAdmin && !isCollector && <NetworkSubmissions />}
        <div className="grid grid--map">
          <section className="card" id="saved-map">
            <div className="card__header">
              <div>
                <h2>{t('Saved location map')}</h2>
                <span className="muted">{geocodedLocations.length} / {locations.length} {t('locations mapped')}</span>
              </div>
              <Button size="sm" loading={routeRequest.status === 'loading'} disabled={status !== 'ready'} onClick={optimizeRoute}>
                Optimize pending deliveries
              </Button>
            </div>
            {routeRequest.status === 'loading' && <p className="snehbhoj-map__loading" role="status">{t('Optimizing pending deliveries…')}</p>}
            {routeRequest.status === 'error' && <div className="snehbhoj-map__error" role="alert">
              <strong>{t('Optimized route unavailable')}</strong>
              <span>{routeRequest.error}</span>
            </div>}
            <div className="maps-toolbar">
              <label className="maps-search" htmlFor="saved-location-search">
                <span>{t('maps.search.label')}</span>
                <input
                  id="saved-location-search"
                  type="search"
                  list="saved-location-options"
                  value={searchText}
                  placeholder={t('maps.search.placeholder')}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSearchText(value);
                    const match = geocodedLocations.find((location) => `${location.name} · #${location.id}` === value
                      || (location.address && `${location.address} · ${location.name} · #${location.id}` === value));
                    if (match) {
                      setSelectedLocationId(match.id);
                      setVisibleTypes((current) => new Set(current).add(match.type));
                    }
                  }}
                />
                <datalist id="saved-location-options">
                  {geocodedLocations.map((location) => <option key={location.id} value={`${location.name} · #${location.id}`}>{location.address || location.type}</option>)}
                  {geocodedLocations.filter((location) => location.address).map((location) => <option key={`address-${location.id}`} value={`${location.address} · ${location.name} · #${location.id}`} />)}
                </datalist>
              </label>
              <div className="maps-filters" role="group" aria-label={t('maps.filters.label')}>
                <span>{t('maps.filters.heading')}</span>
                {mapTypes.map((type) => <button
                  key={type.key}
                  type="button"
                  className={`maps-filter--${type.style}${visibleTypes.has(type.key) ? ' is-active' : ''}`}
                  aria-pressed={visibleTypes.has(type.key)}
                  onClick={() => setVisibleTypes((current) => {
                    const next = new Set(current);
                    if (next.has(type.key)) next.delete(type.key);
                    else next.add(type.key);
                    return next;
                  })}
                ><span className={`maps-filter__dot--${type.style}`} aria-hidden="true" />{t(type.translation)}</button>)}
              </div>
            </div>
            <LeafletMap
              locations={locations}
              collectors={collectors}
              connections={edges}
              roadGeometry={routeRequest.result?.roadGeometry}
              optimizedStops={routeRequest.result?.orderedStops}
              fitLocationIds={routeRequest.result?.pathLocationIds}
              visibleLocationIds={visibleLocationIds}
              focusLocationId={selectedLocationId}
              selectedLocationId={selectedLocationId}
              onSelectLocation={setSelectedLocationId}
              showConnections
              height={560}
            />
          </section>
          <aside className="stack">
            <section className="maps-stats" aria-label={t('Location counts')}>
              {Object.entries(counts).map(([type, count]) => <div className={`maps-stat maps-stat--${type}`} key={type}>
                <span className="maps-stat__count">{count}</span><span>{t(`maps.stats.${type}`)}</span>
              </div>)}
            </section>
            {routeRequest.result && <section className="maps-panel card" aria-live="polite">
              <div className="maps-panel__heading">
                <span className="maps-panel__icon"><Icon name="route" size={18} /></span>
                <h2>{t('Optimized Route Summary')}</h2>
              </div>
              <dl className="route-map__metrics">
                <div><dt>{t('Total optimized distance')}</dt><dd>{(routeRequest.result.distanceMeters / 1000).toFixed(1)} km</dd></div>
                <div><dt>{t('Estimated total duration')}</dt><dd>{formatMinutes(Math.ceil(routeRequest.result.durationSeconds / 60), language)}</dd></div>
                <div><dt>{t('Pending deliveries')}</dt><dd>{routeRequest.result.shipmentCount}</dd></div>
              </dl>
              {routeRequest.result.skippedOrders?.length > 0 && <p className="text-danger" role="note">
                {t('{count} pending order(s) were not routed because a stop is missing valid Greater Mumbai coordinates or has the wrong type:', { count: routeRequest.result.skippedOrders.length })}
                {' '}{routeRequest.result.skippedOrders.map((order) => `#${order.orderId}`).join(', ')}
              </p>}
              {unroutedLocationCount > 0 && <p className="muted" role="note">
                {t('{count} saved location(s) are not part of any pending order, so they are not in this route.', { count: unroutedLocationCount })}
              </p>}
              <ol className="maps-missing-list" aria-label={t('Optimized pickup and delivery stops')}>
                {routeRequest.result.orderedStops.map((stop) => (
                  <li key={`${stop.orderId}-${stop.action}-${stop.sequence}`}>
                    <span><strong>{stop.sequence}. {t(stop.action === 'PICKUP' ? 'Pickup stop' : 'Delivery stop')}</strong><small>#{stop.orderId}</small></span>
                    <small>{stop.locationName}</small>
                  </li>
                ))}
              </ol>
            </section>}
            <section className="maps-panel card">
              <div className="maps-panel__heading"><span className="maps-panel__icon"><Icon name="map" size={18} /></span><h2>{t('maps.location.details')}</h2></div>
              {selectedLocation ? <dl className="maps-location-details">
                <div><dt>{t('maps.location.name')}</dt><dd>{selectedLocation.name}</dd></div>
                <div><dt>{t('maps.location.address')}</dt><dd>{selectedLocation.address || t('maps.location.no_address')}</dd></div>
                <div><dt>{t('maps.location.type_label')}</dt><dd>{t(selectedLocation.type)}</dd></div>
                <div><dt>{t('Coordinates')}</dt><dd>{selectedLocation.latitude ?? '—'}, {selectedLocation.longitude ?? '—'}</dd></div>
                <div><dt>{t('maps.collector_start')}</dt><dd>{collectors.filter((collector) => Number(collector.start_location_id) === Number(selectedLocation.id)).map((collector) => collector.name).join(', ') || '—'}</dd></div>
              </dl> : <p className="maps-panel__empty">{t('maps.location.select_prompt')}</p>}
            </section>
            {missingCoordinates.length > 0 && <section className="card">
              <div className="card__header"><h2>{t('Locations unavailable on the service-area map')}</h2><span className="muted">{missingCoordinates.length}</span></div>
              <p className="muted">{t('These saved records need valid Greater Mumbai latitude and longitude to appear on the map.')}</p>
              <ul className="maps-missing-list">{missingCoordinates.map((location) => <li key={location.id}>
                <span>{location.name}</span><small>#{location.id} · {coordinateIssues(location, t)}</small>
              </li>)}</ul>
              {isAdmin && <Link className="maps-text-link" to="/map-setup">{t('Open Map Setup')} <Icon name="arrow" size={15} /></Link>}
            </section>}
            {status === 'loading' && <p className="muted" role="status">{t('Loading saved locations and collectors…')}</p>}
            {status === 'ready' && locations.length === 0 && <EmptyState icon="map" title={t('No saved locations')} message={t('Add verified network locations before using the live map.')} />}
          </aside>
        </div>
        {!isAdmin && isCollector && <NetworkSubmissions />}
      </div>
    </PageLayout>
  );
}
