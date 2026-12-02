import { useEffect } from 'react';
import Icon from './Icon';
import { useLanguage } from '../../context/LanguageContext';

export default function Modal({ title, onClose, children, footer, wide = false }) {
  const { t } = useLanguage();

  useEffect(() => {
    const onKeyDown = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal--wide' : ''}`} role="dialog" aria-modal="true" aria-label={t(title)}>
        <div className="modal__header">
          <h2>{t(title)}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('Close dialog')}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>
  );
}
