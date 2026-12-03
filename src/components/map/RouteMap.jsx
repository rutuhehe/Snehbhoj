import { useMemo } from 'react';
import NetworkMap from './NetworkMap';
import MapLegend from './MapLegend';
import { collectorColor } from '../../utils/collectors';
import GoogleNetworkMap from './GoogleNetworkMap';
import { GOOGLE_MAPS_CONFIGURED } from '../../utils/googleMaps';
import { useLanguage } from '../../context/LanguageContext';
import { formatMinutes } from '../../utils/format';

function geographicDistanceKm(pathIds, locations) {
  const coordinates = new Map(locations
    .filter((location) => location.latitude != null && location.longitude != null)
    .map((location) => [Number(location.id), [Number(location.latitude), Number(location.longitude)]]));
  const radians = (degrees) => degrees * Math.PI / 180;
  let distance = 0;
  for (let index = 1; index < pathIds.length; index += 1) {
    const from = coordinates.get(Number(pathIds[index - 1]));
    const to = coordinates.get(Number(pathIds[index]));
    if (!from || !to) return null;
    const [lat1, lon1] = from.map(radians);
    const [lat2, lon2] = to.map(radians);
    const raw = Math.sin((lat2 - lat1) / 2) ** 2
      + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
    const a = Math.min(1, Math.max(0, raw));
    distance += 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  return distance;
}

// Shows one collector's route on top of the network diagram.
export default function RouteMap({ locations, edges, route }) {
  const { t, language } = useLanguage();
  const hasCoordinates = locations.some((location) => location.latitude != null && location.longitude != null);
  const pathIds = route?.path_location_ids ?? route?.stops?.map((stop) => stop.location_id) ?? [];
  const approximateDistance = useMemo(() => geographicDistanceKm(pathIds, locations), [pathIds, locations]);
  return (
    // --route-color is picked up by the route line, arrows, stop badges and legend.
    <div className="route-map" style={route ? { '--route-color': collectorColor(route.collector_id) } : undefined}>
      {GOOGLE_MAPS_CONFIGURED && hasCoordinates
        ? <GoogleNetworkMap locations={locations} edges={edges} route={route} showSearch={false} />
        : <NetworkMap locations={locations} edges={edges} route={route} labelMode="route" />}
      {route && (
        <p className="google-network-map__hint">
          {t('Dijkstra network travel time')}: {formatMinutes(route.total_time, language)}
          {approximateDistance != null && ` · ${t('Approx. coordinate distance')}: ${approximateDistance.toFixed(1)} km`}
        </p>
      )}
      <MapLegend showRoute />
    </div>
  );
}
