import Icon from './Icon';
import { useLanguage } from '../../context/LanguageContext';

// tone: info | warning | error | success
export default function Banner({ tone = 'info', title, children, action }) {
  const { t } = useLanguage();
  const icon = tone === 'success' ? 'check' : tone === 'info' ? 'info' : 'alert';
  return (
    <div className={`banner banner--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={icon} size={19} />
      <div className="banner__text">
        {title && <strong>{t(title)}</strong>}
        {typeof children === 'string' ? <span>{t(children)}</span> : children && <span>{children}</span>}
      </div>
      {action}
    </div>
  );
}
