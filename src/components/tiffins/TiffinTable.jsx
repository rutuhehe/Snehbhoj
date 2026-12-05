import StatusBadge from '../common/StatusBadge';
import Button from '../common/Button';
import { tiffinLabel } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';
import { formatMinutes } from '../../utils/format';

export default function TiffinTable({ tiffins, locationName, collectors = [], isAdmin = false, onEdit, onDelete, onAssign, onProgress, progressingOrderId = null }) {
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
                    disabled={['PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(tiffin.status)}
                    onChange={(event) => onAssign(tiffin, event.target.value)}
                  >
                    <option value="">{tiffin.status === 'ASSIGNED' ? t('Unassign') : t('Unassigned')}</option>
                    {collectors.map((collector) => (
                      <option key={collector.id} value={collector.id} disabled={collector.status === 'INACTIVE'}>
                        {collector.name}{collector.status === 'INACTIVE' ? ` (${t('Inactive')})` : ''}
                      </option>
                    ))}
                  </select>
                </td>
              )}
              <td className="table__actions">
                {tiffin.status === 'DELIVERED' ? (
                  <StatusBadge status="DELIVERED" label="stats.completed" />
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="check"
                    loading={progressingOrderId === tiffin.id}
                    disabled={progressingOrderId != null && progressingOrderId !== tiffin.id}
                    onClick={() => onProgress(tiffin)}
                  >
                    {t({
                      PENDING: 'Assign',
                      ASSIGNED: 'Mark picked up',
                      PICKED_UP: 'Mark in transit',
                      IN_TRANSIT: 'Mark delivered',
                    }[tiffin.status] || 'Update status')}
                  </Button>
                )}
                {isAdmin && <>
                  <Button size="sm" variant="ghost" icon="edit" onClick={() => onEdit(tiffin)} aria-label={t('Edit {id}', { id: tiffinLabel(tiffin.id) })}>Edit</Button>
                  <Button size="sm" variant="ghost" icon="trash" className="btn--text-danger" onClick={() => onDelete(tiffin)} aria-label={t('Delete {id}', { id: tiffinLabel(tiffin.id) })}>Delete</Button>
                </>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
