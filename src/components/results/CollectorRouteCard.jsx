import StatusBadge from '../common/StatusBadge';
import Avatar from '../common/Avatar';
import RouteTimeline from './RouteTimeline';
import { collectorColor } from '../../utils/collectors';
import { formatMinutes } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';

// One card per collector. Click to show this route on the map and expand its stops.
export default function CollectorRouteCard({ route, edges = [], selected, onSelect, locationName, warnings }) {
  const { language, t } = useLanguage();
  const missed = warnings.length;
  const stops = route.stops ?? [];

  return (
    <article
      className={`route-card ${selected ? 'is-selected' : ''}`}
      style={{ '--collector-color': collectorColor(route.collector_id) }}
    >
      <button type="button" className="route-card__head" onClick={onSelect} aria-expanded={selected}>
        <Avatar id={route.collector_id} name={route.collector_name} size={40} />
        <div className="route-card__title">
          <h3>{route.collector_name}</h3>
          <span className="route-card__start">{t('Starts at {location}', { location: locationName(route.start_location_id) })}</span>
        </div>
        <StatusBadge status={missed ? 'LATE' : 'ON_TIME'} label={missed ? t('{count} late', { count: missed }) : t('All on time')} />
      </button>

      <dl className="route-card__stats">
        <div>
          <dt>{t('Tiffins')}</dt>
          <dd>{route.tiffin_count}</dd>
        </div>
        <div>
          <dt>{t('Route time')}</dt>
          <dd>{formatMinutes(route.total_time, language)}</dd>
        </div>
      </dl>

      {selected && <RouteTimeline stops={stops} edges={edges} locationName={locationName} />}
    </article>
  );
}
