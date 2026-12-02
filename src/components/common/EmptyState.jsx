import Icon from './Icon';
import { useLanguage } from '../../context/LanguageContext';

export default function EmptyState({ icon = 'info', title, message, children }) {
  const { t } = useLanguage();

  return (
    <div className="empty-state">
      <div className="empty-state__icon">
        <Icon name={icon} size={26} />
      </div>
      <h3>{t(title)}</h3>
      {message && <p>{t(message)}</p>}
      {children && <div className="empty-state__actions">{children}</div>}
    </div>
  );
}
