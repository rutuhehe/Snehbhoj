import { useEffect, useMemo, useRef, useState } from 'react';
import { divIcon, latLngBounds } from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import EmptyState from '../common/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import { isGreaterMumbaiLocation, resolveGreaterMumbaiMapPick, segmentStaysWithinGreaterMumbai, OUTSIDE_GREATER_MUMBAI_MESSAGE } from '../../../shared/greaterMumbaiServiceArea.js';
import { GREATER_MUMBAI_CENTER_LEAFLET, GREATER_MUMBAI_MAP_BOUNDS, GREATER_MUMBAI_MAX_ZOOM, GREATER_MUMBAI_MIN_ZOOM } from '../../config/greaterMumbaiMap.js';

function validLocations(locations) {
  return locations.filter((location) => location.latitude != null && location.longitude != null
    && Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude))
    && isGreaterMumbaiLocation(location));
}

function markerPresentation(location, collectors, route) {
  const routeStops = (route?.stops ?? []).filter((stop) => Number(stop.location_id) === Number(location.id));
  const startCollectors = collectors.filter((collector) => Number(collector.start_location_id) === Number(location.id));
  const selectedStop = routeStops[0];
  const kind = selectedStop
    ? `route-${String(selectedStop.action || 'via').toLowerCase()}`
    : startCollectors.length
      ? 'collector-start'
      : `location-${String(location.type || 'home').toLowerCase()}`;
  const label = selectedStop
    ? selectedStop.action === 'START' ? 'S' : selectedStop.action === 'VIA' ? '·' : `${selectedStop.stop_order}`
    : startCollectors.length ? 'C' : String(location.type || 'L').slice(0, 1);
  return { kind, label, routeStops, startCollectors };
}

function locationIcon(kind, label) {
  return divIcon({
    className: `snehbhoj-map-marker snehbhoj-map-marker--${kind}`,
    html: `<span><b>${label}</b></span>`,
    iconSize: [34, 40],
    iconAnchor: [17, 38],
    popupAnchor: [0, -34],
  });
}

function FitMap({ locations, roadCoordinates, fitLocationIds }) {
  const map = useMap();
  const didInitialFit = useRef(false);
  useEffect(() => {
    if (!didInitialFit.current) {
      map.fitBounds(GREATER_MUMBAI_MAP_BOUNDS, { padding: [16, 16], maxZoom: 12 });
      didInitialFit.current = true;
      return;
    }
    const fitIds = fitLocationIds ? new Set(fitLocationIds.map(Number)) : null;
    const fitLocations = fitIds ? locations.filter((location) => fitIds.has(Number(location.id))) : locations;
    const points = [
      ...fitLocations.map((location) => [Number(location.latitude), Number(location.longitude)]),
      ...(roadCoordinates ?? []).map(([longitude, latitude]) => [latitude, longitude]),
    ];
    if (points.length > 1) map.fitBounds(latLngBounds(points).pad(0.04), { maxZoom: 15 });
    else if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(GREATER_MUMBAI_MAP_BOUNDS, { padding: [16, 16], maxZoom: 12 });
  }, [fitLocationIds, map, locations, roadCoordinates]);
  return null;
}

function ResizeMap() {
  const map = useMap();
  useEffect(() => {
    const element = map.getContainer();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer?.observe(element);
    const handleResize = () => map.invalidateSize({ pan: false });
    window.addEventListener('resize', handleResize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [map]);
  return null;
}

function PickCoordinates({ onMapPick, onMapPickRejected }) {
  useMapEvents({
    click(event) {
      const selection = resolveGreaterMumbaiMapPick(event.latlng.lat, event.latlng.lng);
      if (!selection) {
        onMapPickRejected?.(OUTSIDE_GREATER_MUMBAI_MESSAGE);
        return;
      }
      onMapPick?.(selection);
    },
  });
  return null;
}

function FocusLocation({ location }) {
  const map = useMap();
  useEffect(() => {
    if (location) map.flyTo([Number(location.latitude), Number(location.longitude)], Math.max(map.getZoom(), 14), { duration: 0.45 });
  }, [location, map]);
  return null;
}

function FocusCoordinates({ coordinates }) {
  const map = useMap();
  const latitude = Number(coordinates?.latitude);
  const longitude = Number(coordinates?.longitude);
  useEffect(() => {
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 15), { duration: 0.45 });
    }
  }, [latitude, longitude, map]);
  return null;
}

/** Shared OSM map for the saved Dabbawala network, location editing and route results. */
export default function LeafletMap({
  locations = [],
  collectors = [],
  connections = [],
  route = null,
  roadGeometry = null,
  optimizedStops = [],
  selectedCoordinates = null,
  selectedLocationId = null,
  fitLocationIds = null,
  focusLocationId = null,
  visibleLocationIds = null,
  onSelectLocation,
  onMapPick,
  onMapPickRejected,
  showConnections = false,
  height = 480,
  className = '',
}) {
  const { t } = useLanguage();
  const [tilesLoaded, setTilesLoaded] = useState(false);
  const [tileError, setTileError] = useState('');
  const mappedLocations = useMemo(() => [...new Map(validLocations(locations).map((location) => [Number(location.id), location])).values()], [locations]);
  const displayedLocations = useMemo(() => visibleLocationIds
    ? mappedLocations.filter((location) => visibleLocationIds.has(Number(location.id)))
    : mappedLocations, [mappedLocations, visibleLocationIds]);
  const locationsById = useMemo(() => new Map(displayedLocations.map((location) => [Number(location.id), location])), [displayedLocations]);
  const focusedLocation = displayedLocations.find((location) => Number(location.id) === Number(focusLocationId));
  const showSelectedCoordinate = selectedCoordinates
    && isGreaterMumbaiLocation(selectedCoordinates)
    && !displayedLocations.some((location) => Number(location.latitude) === Number(selectedCoordinates.latitude)
      && Number(location.longitude) === Number(selectedCoordinates.longitude));
  const roadCoordinates = roadGeometry?.coordinates ?? [];
  const graphLines = useMemo(() => {
    if (!showConnections) return [];
    return connections.flatMap((connection) => {
      const from = locationsById.get(Number(connection.from_id));
      const to = locationsById.get(Number(connection.to_id));
      const positions = from && to ? [[Number(from.latitude), Number(from.longitude)], [Number(to.latitude), Number(to.longitude)]] : null;
      return positions && segmentStaysWithinGreaterMumbai([positions[0][1], positions[0][0]], [positions[1][1], positions[1][0]])
        ? [{ connection, positions }]
        : [];
    });
  }, [connections, locationsById, showConnections]);

  if (!mappedLocations.length && !onMapPick) {
    return <div className={`snehbhoj-map ${className}`} style={{ minHeight: height }}>
      <EmptyState icon="map" title={t('No mapped locations')} message={t('Saved locations need both latitude and longitude to appear on the map.')} />
    </div>;
  }

  return (
    <div className={`snehbhoj-map ${className}`} style={{ '--snehbhoj-map-height': typeof height === 'number' ? `${height}px` : height }}>
      {tileError && <p className="snehbhoj-map__notice" role="status">{t('Map tiles could not be loaded. Check your connection; location and route data are still available.')}</p>}
      {!tilesLoaded && !tileError && <p className="snehbhoj-map__loading" role="status">{t('Loading OpenStreetMap tiles…')}</p>}
      {locations.length > mappedLocations.length && <p className="snehbhoj-map__notice" role="status">
        {t('{count} saved location(s) are missing valid latitude/longitude or are outside Greater Mumbai and are not mapped.', { count: locations.length - mappedLocations.length })}
      </p>}
      {mappedLocations.length > 0 && displayedLocations.length === 0 && <p className="snehbhoj-map__notice" role="status">{t('No locations match the selected map filters.')}</p>}
      <MapContainer className="snehbhoj-map__canvas" center={GREATER_MUMBAI_CENTER_LEAFLET} zoom={11} minZoom={GREATER_MUMBAI_MIN_ZOOM} maxZoom={GREATER_MUMBAI_MAX_ZOOM} maxBounds={GREATER_MUMBAI_MAP_BOUNDS} maxBoundsViscosity={1.0} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{
            load: () => { setTilesLoaded(true); setTileError(''); },
            tileerror: () => { setTilesLoaded(true); setTileError('tiles'); },
          }}
        />
        <FitMap locations={displayedLocations} roadCoordinates={roadCoordinates} fitLocationIds={fitLocationIds} />
        <FocusLocation location={focusedLocation} />
        {selectedCoordinates && isGreaterMumbaiLocation(selectedCoordinates) && <FocusCoordinates coordinates={selectedCoordinates} />}
        <ResizeMap />
        {onMapPick && <PickCoordinates onMapPick={onMapPick} onMapPickRejected={onMapPickRejected} />}
        {graphLines.map(({ connection, positions }) => (
          <Polyline
            key={`connection-${connection.id}`}
            positions={positions}
            pathOptions={{
              color: connection.blocked ? 'var(--red)' : connection.mode === 'TRAIN' ? 'var(--train)' : connection.mode === 'CYCLE' ? 'var(--success)' : '#aaa09b',
              weight: connection.mode === 'TRAIN' ? 4 : 3,
              opacity: connection.blocked ? 0.75 : 0.6,
              dashArray: connection.blocked ? '9 5' : connection.mode === 'WALK' ? '1 5' : connection.mode === 'CYCLE' ? '8 5' : undefined,
            }}
          />
        ))}
        {roadCoordinates.length > 1 && <Polyline positions={roadCoordinates.map(([longitude, latitude]) => [latitude, longitude])}
          pathOptions={{ color: 'var(--route)', weight: 6, opacity: 0.9 }} />}
        {showSelectedCoordinate && <Marker
          key="selected-coordinate"
          position={[Number(selectedCoordinates.latitude), Number(selectedCoordinates.longitude)]}
          icon={locationIcon('location-selected is-active', '+')}
          interactive={false}
          keyboard={false}
          zIndexOffset={1000}
        />}
        {displayedLocations.map((location) => {
          const presentation = markerPresentation(location, collectors, route);
          const active = Number(selectedLocationId) === Number(location.id);
          const icon = locationIcon(`${presentation.kind}${active ? ' is-active' : ''}`, presentation.label);
          return <Marker
            key={`location-${location.id}`}
            position={[Number(location.latitude), Number(location.longitude)]}
            icon={icon}
            eventHandlers={{ click: () => onSelectLocation?.(location.id) }}
          >
            <Popup>
              <strong>{location.name}</strong>
              <div>{location.type}</div>
              {location.address && <div>{location.address}</div>}
              {presentation.startCollectors.length > 0 && <div>{t('Collector start')}: {presentation.startCollectors.map((collector) => collector.name).join(', ')}</div>}
              {presentation.routeStops.map((stop, index) => <div key={`${stop.stop_order}-${index}`}>
                {stop.action === 'START' ? t('Route start') : `${t(stop.action === 'PICKUP' ? 'Pickup' : stop.action === 'DROP' ? 'Drop-off' : stop.action)} · ${t('stop')} ${Number(stop.stop_order) + 1}`}
              </div>)}
              {active && <div>{t('Selected location')}</div>}
            </Popup>
          </Marker>;
        })}
        {optimizedStops.map((stop) => <Marker
          key={`optimized-stop-${stop.orderId}-${stop.action}-${stop.sequence}`}
          position={[Number(stop.latitude), Number(stop.longitude)]}
          icon={locationIcon(stop.action === 'PICKUP' ? 'route-pickup' : 'route-drop', String(stop.sequence))}
          interactive={false}
          keyboard={false}
          zIndexOffset={1000}
        />)}
      </MapContainer>
    </div>
  );
}
