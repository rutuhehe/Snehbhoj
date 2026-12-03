import StatusBadge from '../common/StatusBadge';
import Button from '../common/Button';
import Avatar from '../common/Avatar';
import { collectorLabel } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';

// assignedCounts: Map(collectorId -> tiffins assigned in the latest optimisation run)
export default function CollectorTable({ collectors, locationName, assignedCounts, onEdit, onDelete }) {
  const { t } = useLanguage();

  return (
    <div className="table-wrap">
      <table className="table table--compact">
        <thead>
          <tr>
            <th>{t('Collector')}</th>
            <th>{t('Capacity')}</th>
            <th>{t('Account status')}</th>
            <th>{t('Starting location')}</th>
            <th>{t('Assigned tiffins')}</th>
            <th>{t('Availability')}</th>
            <th className="table__actions">{t('Actions')}</th>
          </tr>
        </thead>
        <tbody>
          {collectors.map((collector) => {
            const assigned = assignedCounts.get(collector.id);
            return (
              <tr key={collector.id}>
                <td>
                  <span className="person">
                    <Avatar id={collector.id} name={collector.name} size={32} />
                    <span>
                      <strong>{collector.name}</strong>
                      <small>{collectorLabel(collector.id)}</small>
                    </span>
                  </span>
                </td>
                <td>{collector.capacity} {t('tiffins')}</td>
                <td><StatusBadge status={collector.status ?? 'ACTIVE'} /></td>
                <td>{locationName(collector.start_location_id)}</td>
                <td>{assigned !== undefined ? `${assigned} of ${collector.capacity}` : '—'}</td>
                <td>
                  <StatusBadge status={collector.status === 'INACTIVE' ? 'INACTIVE' : assigned !== undefined ? 'ON_ROUTE' : 'AVAILABLE'} />
                </td>
                <td className="table__actions">
                  <Button size="sm" variant="ghost" icon="edit" onClick={() => onEdit(collector)} aria-label={t('Edit {collector}', { collector: collector.name })} title="Edit" />
                  <Button size="sm" variant="ghost" icon="trash" className="btn--text-danger" onClick={() => onDelete(collector)} aria-label={t('Delete {name}', { name: collector.name })} title="Delete" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
