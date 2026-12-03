import StatusBadge from '../common/StatusBadge';
import Button from '../common/Button';
import { useLanguage } from '../../context/LanguageContext';

export default function LocationTable({ locations, selectedId, onSelect, onEdit, onDelete }) {
  const { t } = useLanguage();

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>{t('Name')}</th>
            <th>{t('Type')}</th>
            <th>X</th>
            <th>Y</th>
            <th>{t('Coordinates')}</th>
            <th>{t('Address')}</th>
            <th className="table__actions">{t('Actions')}</th>
          </tr>
        </thead>
        <tbody>
          {locations.map((loc) => (
            <tr key={loc.id} className={loc.id === selectedId ? 'is-selected' : ''}>
              <td>{loc.id}</td>
              <td>
                <button type="button" className="link-btn" onClick={() => onSelect(loc.id)}>
                  {loc.name}
                </button>
              </td>
              <td>
                <StatusBadge status={loc.type} />
              </td>
              <td>{loc.x}</td>
              <td>{loc.y}</td>
              <td>{loc.latitude != null && loc.longitude != null ? `${loc.latitude}, ${loc.longitude}` : '—'}</td>
              <td>{loc.address || '—'}</td>
              <td className="table__actions">
                <Button size="sm" variant="ghost" icon="edit" onClick={() => onEdit(loc)} aria-label={t('Edit {name}', { name: loc.name })}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" icon="trash" className="btn--text-danger" onClick={() => onDelete(loc)} aria-label={t('Delete {name}', { name: loc.name })}>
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
