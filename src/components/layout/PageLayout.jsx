import { useAppData } from '../../context/AppDataContext';
import LoadingState from '../common/LoadingState';
import Banner from '../common/Banner';
import Button from '../common/Button';
import { useLanguage } from '../../context/LanguageContext';

// Standard page frame: title, description, header actions, then the page content.
// Also handles the initial "loading data" and "could not load" states for every page.
export default function PageLayout({ title, description, actions, children, hideHeader = false }) {
  const { status, loadError, retryLoad } = useAppData();
  const { t } = useLanguage();

  return (
    <div className="page">
      {!hideHeader && (
        <div className="page__header">
          <div>
            <h1>{t(title)}</h1>
            {description && <p>{t(description)}</p>}
          </div>
          {actions && <div className="page__actions">{actions}</div>}
        </div>
      )}

      {status === 'loading' && <LoadingState message={t('page.loading')} />}
      {status === 'error' && (
        <Banner
          tone="error"
          title={t('page.error')}
          action={
            <Button size="sm" variant="secondary" onClick={retryLoad}>
              {t('page.retry')}
            </Button>
          }
        >
          {loadError}
        </Banner>
      )}
      {status === 'ready' && children}
    </div>
  );
}
