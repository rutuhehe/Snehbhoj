import StatusBadge from '../common/StatusBadge';
import Button from '../common/Button';
import { tiffinLabel } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';
import { formatMinutes } from '../../utils/format';

export default function TiffinTable({ tiffins, locationName, collectors = [], isAdmin = false, isCollector = false, onEdit, onDelete, onAssign, onDeliver }) {
  const { language, t } = useLanguage();

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>{t('Tiffin ID')}</th>
            <th>{t('Pickup location')}</th>
            <th>{t('Destination')}</th>
            <th>{t('Deadline')}</th>
            <th>{t('Status')}</th>
            {isAdmin && <th>{t('Collector')}</th>}
            <th className="table__actions">{t('Actions')}</th>
          </tr>
        </thead>
        <tbody>
          {tiffins.map((tiffin) => (
            <tr key={tiffin.id}>
              <td>
                <strong>{tiffinLabel(tiffin.id)}</strong>
              </td>
              <td>{locationName(tiffin.pickup_id)}</td>
              <td>{locationName(tiffin.dest_id)}</td>
              <td>{formatMinutes(tiffin.deadline_min, language)}</td>
              <td>
                <StatusBadge status={tiffin.status} />
              </td>
              {isAdmin && (
                <td>
                  <select
                    aria-label={t('Assign {id} to collector', { id: tiffinLabel(tiffin.id) })}
                    value={tiffin.collector_id ?? ''}
                    disabled={tiffin.status === 'DELIVERED'}
                    onChange={(event) => onAssign(tiffin, event.target.value)}
                  >
                    <option value="">{tiffin.status === 'ASSIGNED' ? t('Unassign') : t('Unassigned')}</option>
                    {collectors.map((collector) => <option key={collector.id} value={collector.id}>{collector.name}</option>)}
                  </select>
                </td>
              )}
              <td className="table__actions">
                {isAdmin && <>
                  <Button size="sm" variant="ghost" icon="edit" onClick={() => onEdit(tiffin)} aria-label={t('Edit {id}', { id: tiffinLabel(tiffin.id) })}>Edit</Button>
                  <Button size="sm" variant="ghost" icon="trash" className="btn--text-danger" onClick={() => onDelete(tiffin)} aria-label={t('Delete {id}', { id: tiffinLabel(tiffin.id) })}>Delete</Button>
                </>}
                {isCollector && tiffin.status === 'ASSIGNED' && <Button size="sm" variant="secondary" icon="check" onClick={() => onDeliver(tiffin)}>{t('Mark delivered')}</Button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
