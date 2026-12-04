import { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { formatMinutes } from '../../utils/format';
import LeafletMap from './LeafletMapLoader';
import { getOrsRoadRoute } from '../../services/orsService';

export default function RouteMap({ locations, edges = [], collectors = [], route }) {
  const { t, language } = useLanguage();
  const [roadRoute, setRoadRoute] = useState(null);
  const [roadStatus, setRoadStatus] = useState('idle');
  const [roadError, setRoadError] = useState('');
  const pathIds = route?.path_location_ids ?? route?.stops?.map((stop) => stop.location_id) ?? [];
  const pathKey = pathIds.map(Number).join(',');

  useEffect(() => {
    let active = true;
    setRoadRoute(null);
    setRoadError('');
    if (!pathIds.length) {
      setRoadStatus('empty');
      return () => { active = false; };
    }

    const controller = new AbortController();
    setRoadStatus('loading');
    getOrsRoadRoute(pathIds, locations, { signal: controller.signal })
      .then((result) => {
        if (!active) return;
        setRoadRoute(result);
        setRoadStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        setRoadError(error.message);
        setRoadStatus('error');
      });
    return () => { active = false; controller.abort(); };
  // pathKey intentionally captures the ordered graph path without depending on a new array identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathKey, locations]);

  const roadMinutes = roadRoute?.durationSeconds == null ? null : Math.ceil(roadRoute.durationSeconds / 60);

  return (
    <div className="route-map" style={{ '--route-color': 'var(--route)' }}>
      {roadStatus === 'loading' && <p className="snehbhoj-map__loading" role="status">{t('Loading ORS road geometry…')}</p>}
      {roadStatus === 'error' && <div className="snehbhoj-map__error" role="alert">
        <strong>{t('Road geometry unavailable')}</strong>
        <span>{roadError}</span>
        <span>{t('The Dijkstra path and graph travel time remain valid; no road route is being shown.')}</span>
      </div>}
      {roadStatus === 'empty' && <p className="snehbhoj-map__notice" role="status">{t('This route has no path geometry to display.')}</p>}
      <LeafletMap
        locations={locations}
        collectors={collectors}
        route={route}
        roadGeometry={roadRoute}
        fitLocationIds={pathIds}
        height={420}
      />
      {route && <dl className="route-map__metrics">
        <div><dt>{t('Dijkstra graph cost')}</dt><dd>{formatMinutes(route.total_time, language)}</dd></div>
        <div><dt>{t('ORS road distance')}</dt><dd>{roadRoute?.distanceMeters == null ? t(roadStatus === 'loading' ? 'Loading…' : 'Unavailable') : `${(roadRoute.distanceMeters / 1000).toFixed(1)} km`}</dd></div>
        <div><dt>{t('ORS estimated road time')}</dt><dd>{roadMinutes == null ? t(roadStatus === 'loading' ? 'Loading…' : 'Unavailable') : formatMinutes(roadMinutes, language)}</dd></div>
      </dl>}
      <p className="route-map__note">{t('ORS provides shortest road geometry and road estimates only. The ordered stops and graph cost come from Dijkstra.')}</p>
    </div>
  );
}
