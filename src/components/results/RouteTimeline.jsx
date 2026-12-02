import Icon from '../common/Icon';
import StatusBadge from '../common/StatusBadge';
import { tiffinLabel } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';
import { formatMinutes } from '../../utils/format';

const STOP_ICONS = { START: 'flag', PICKUP: 'pickup', DROP: 'dropoff' };

// Finds the train connection directly joining two consecutive stops, if there is one.
// A simple lookup for display only: the stops and their order come from the backend.
function findTrainLeg(edges, from, to) {
  return edges.find(
    (e) => e.mode === 'TRAIN' && ((e.from_id === from && e.to_id === to) || (e.from_id === to && e.to_id === from)),
  );
}

export default function RouteTimeline({ stops, edges, locationName }) {
  const { language, t } = useLanguage();

  return (
    <ol className="timeline">
      {stops.map((stop, index) => {
        const previous = stops[index - 1];
        const train = previous && findTrainLeg(edges, previous.location_id, stop.location_id);
        const rideMinutes =
          train && stop.arrival_min !== undefined && previous.arrival_min !== undefined
            ? stop.arrival_min - previous.arrival_min
            : train?.time_min;
        // The first stop is marked as the start even if tiffins are picked up there.
        const icon = STOP_ICONS[index === 0 ? 'START' : stop.action];

        return (
          <li key={stop.stop_order} className="timeline__step">
            {train && (
              <div className="timeline__leg">
                <span className="timeline__time" />
                <span className="timeline__marker timeline__marker--train">
                  <Icon name="train" size={14} />
                </span>
                <span className="timeline__leg-text">{t('Train ride')} · {formatMinutes(rideMinutes, language)}</span>
              </div>
            )}
            <div className={`timeline__stop timeline__stop--${String(stop.action).toLowerCase()}`}>
              <span className="timeline__time">{stop.arrival_min !== undefined ? formatMinutes(stop.arrival_min, language) : '—'}</span>
              <span className="timeline__marker">{icon && <Icon name={icon} size={14} />}</span>
              <div className="timeline__body">
                <strong>{locationName(stop.location_id)}</strong>
                <div className="timeline__meta">
                  {stop.action === 'VIA' ? <span>{t('Pass through')}</span> : <StatusBadge status={stop.action} />}
                  {stop.tiffin_ids.length > 0 && <span>{stop.tiffin_ids.map(tiffinLabel).join(', ')}</span>}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
