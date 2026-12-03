import { useMemo, useState } from 'react';
import Button from '../common/Button';
import { tiffinLabel } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';

export default function RoutePlanEditor({ collectors, tiffins, locations, plans, onPlansChange }) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState({});
  const locationById = useMemo(() => new Map(locations.map((location) => [location.id, location])), [locations]);

  const setStops = (collectorId, stops) => onPlansChange((current) => ({ ...current, [collectorId]: stops }));
  const move = (collectorId, stops, index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= stops.length) return;
    const next = [...stops];
    [next[index], next[target]] = [next[target], next[index]];
    setStops(collectorId, next);
  };

  return (
    <section className="card route-plan-editor">
      <div className="card__header"><h2>{t('Admin ordered route stops')}</h2></div>
      <p className="muted">{t('Assign orders on the Orders page. Add each pickup and delivery stop below and move stops into the exact sequence you want. Dijkstra connects consecutive stops; it does not choose the order.')}</p>
      <div className="stack">
        {collectors.filter((collector) => collector.status !== 'INACTIVE').map((collector) => {
          const candidates = tiffins.filter((order) => order.collector_id === collector.id && order.status === 'ASSIGNED');
          const stops = (plans[collector.id] ?? []).filter((stop) => candidates.some((order) => order.id === stop.orderId));
          const selectedStop = selected[collector.id] ?? { action: 'PICKUP', orderId: '' };
          const selectedOrder = candidates.find((order) => order.id === Number(selectedStop.orderId));
          const alreadyAdded = selectedStop.orderId && stops.some((stop) => stop.orderId === Number(selectedStop.orderId) && stop.action === selectedStop.action);
          const selectedLocation = selectedOrder
            ? locationById.get(selectedStop.action === 'PICKUP' ? selectedOrder.pickup_id : selectedOrder.dest_id)
            : null;
          return <article className="card" key={collector.id}>
            <div className="card__header"><h3>{collector.name}</h3><span className="muted">{stops.length} {t('ordered stops')}</span></div>
            <div className="form__row">
              <label className="field" htmlFor={`route-action-${collector.id}`}>{t('Stop action')}
                <select id={`route-action-${collector.id}`} value={selectedStop.action} onChange={(event) => setSelected((current) => ({ ...current, [collector.id]: { ...selectedStop, action: event.target.value, orderId: '' } }))}>
                  <option value="PICKUP">{t('Pickup')}</option><option value="DROP">{t('Drop-off')}</option>
                </select>
              </label>
              <label className="field" htmlFor={`route-order-${collector.id}`}>{t('Tiffin order')}
                <select id={`route-order-${collector.id}`} value={selectedStop.orderId} onChange={(event) => setSelected((current) => ({ ...current, [collector.id]: { ...selectedStop, orderId: event.target.value } }))}>
                  <option value="">{t('Choose a tiffin')}</option>
                  {candidates.filter((order) => !stops.some((stop) => stop.orderId === order.id && stop.action === selectedStop.action)).map((order) => <option key={order.id} value={order.id}>{tiffinLabel(order.id)}</option>)}
                </select>
              </label>
              <Button
                variant="secondary"
                disabled={!selectedOrder || alreadyAdded}
                onClick={() => {
                  setStops(collector.id, [...stops, { action: selectedStop.action, orderId: selectedOrder.id }]);
                  setSelected((current) => ({ ...current, [collector.id]: { action: selectedStop.action, orderId: '' } }));
                }}
              >{t('Add stop')}</Button>
            </div>
            {selectedLocation && <p className="muted">{t('Selected stop location')}: {selectedLocation.name}</p>}
            {stops.length > 0 && <ol className="route-plan-editor__list">
              {stops.map((stop, index) => {
                const order = candidates.find((item) => item.id === stop.orderId);
                const location = order && locationById.get(stop.action === 'PICKUP' ? order.pickup_id : order.dest_id);
                return <li key={`${stop.action}-${stop.orderId}`}>
                  <span>{index + 1}. {t(stop.action === 'PICKUP' ? 'Pickup' : 'Drop-off')} · {tiffinLabel(stop.orderId)} · {location?.name}</span>
                  <span>
                    <Button size="sm" variant="ghost" disabled={index === 0} onClick={() => move(collector.id, stops, index, -1)} aria-label={t('Move stop earlier')}>↑</Button>
                    <Button size="sm" variant="ghost" disabled={index === stops.length - 1} onClick={() => move(collector.id, stops, index, 1)} aria-label={t('Move stop later')}>↓</Button>
                    <Button size="sm" variant="ghost" onClick={() => setStops(collector.id, stops.filter((_, i) => i !== index))}>{t('Remove')}</Button>
                  </span>
                </li>;
              })}
            </ol>}
            {candidates.length === 0 && <p className="muted">{t('No assigned tiffins for this collector.')}</p>}
          </article>;
        })}
      </div>
    </section>
  );
}
