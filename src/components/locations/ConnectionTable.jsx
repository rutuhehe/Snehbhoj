import StatusBadge from '../common/StatusBadge';
import Button from '../common/Button';
import { useLanguage } from '../../context/LanguageContext';
import { formatMinutes } from '../../utils/format';

export default function ConnectionTable({ edges, locationName, onEdit, onDelete, onToggleBlocked }) {
  const { language, t } = useLanguage();

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>{t('From')}</th>
            <th>{t('To')}</th>
            <th>{t('Time')}</th>
            <th>{t('Mode')}</th>
            <th>{t('Status')}</th>
            <th className="table__actions">{t('Actions')}</th>
          </tr>
        </thead>
        <tbody>
          {edges.map((edge) => (
            <tr key={edge.id} className={edge.blocked ? 'is-blocked' : ''}>
              <td>{edge.id}</td>
              <td>{locationName(edge.from_id)}</td>
              <td>{locationName(edge.to_id)}</td>
              <td>{formatMinutes(edge.time_min, language)}</td>
              <td>
                <StatusBadge status={edge.mode} />
              </td>
              <td>
                <StatusBadge status={edge.blocked ? 'BLOCKED' : 'OPEN'} />
              </td>
              <td className="table__actions">
                <Button size="sm" variant="ghost" icon={edge.blocked ? 'check' : 'ban'} onClick={() => onToggleBlocked(edge)}>
                  {edge.blocked ? 'Unblock' : 'Block'}
                </Button>
                <Button size="sm" variant="ghost" icon="edit" onClick={() => onEdit(edge)} aria-label={t('Edit connection')}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" icon="trash" className="btn--text-danger" onClick={() => onDelete(edge)} aria-label={t('Delete connection')}>
                  Delete
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
