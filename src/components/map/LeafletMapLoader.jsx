import { lazy, Suspense } from 'react';
import { useLanguage } from '../../context/LanguageContext';

const LeafletMap = lazy(() => import('./LeafletMap'));

export default function LeafletMapLoader({ height = 460, ...props }) {
  const { t } = useLanguage();
  const fallbackHeight = typeof height === 'number' ? `${height}px` : height;
  return <Suspense fallback={<div className="snehbhoj-map__component-loading" style={{ minHeight: fallbackHeight }} role="status">{t('Loading map component…')}</div>}>
    <LeafletMap height={height} {...props} />
  </Suspense>;
}
