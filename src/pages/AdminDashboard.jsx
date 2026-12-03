import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon';
import StatCard from '../components/common/StatCard';
import NetworkMap from '../components/map/NetworkMap';
import MapLegend from '../components/map/MapLegend';
import GoogleNetworkMap from '../components/map/GoogleNetworkMap';
import { useAppData } from '../context/AppDataContext';
import { useLanguage } from '../context/LanguageContext';
import { formatDateTime, formatMinutes } from '../utils/format';
import { GOOGLE_MAPS_CONFIGURED } from '../utils/googleMaps';

const ADMIN_LINKS = [
  { to: '/map-setup', icon: 'map', title: 'admin.home.network_title', text: 'admin.home.network_text' },
  { to: '/tiffin-orders', icon: 'tiffin', title: 'admin.home.orders_title', text: 'admin.home.orders_text' },
  { to: '/collectors', icon: 'user', title: 'admin.home.collectors_title', text: 'admin.home.collectors_text' },
  { to: '/route-results', icon: 'route', title: 'admin.home.routes_title', text: 'admin.home.routes_text' },
  { to: '/run-history', icon: 'history', title: 'admin.home.history_title', text: 'admin.home.history_text' },
];

export default function AdminDashboard() {
  const { t, language } = useLanguage();
  const { locations, edges, collectors, tiffins, latestResult, latestResultError } = useAppData();

  return (
    <div className="stack admin-dashboard">
      <header className="card admin-dashboard__intro">
        <p className="campaign-eyebrow">{t('admin.home.eyebrow')}</p>
        <h1>{t('admin.home.title')}</h1>
        <p className="muted">{t('admin.home.subtitle')}</p>
      </header>

      <section className="grid admin-dashboard__stats" aria-label={t('admin.home.stats_label')}>
        <StatCard label={t('admin.home.locations')} value={locations.length} icon="map" tone="navy" />
        <StatCard label={t('admin.home.connections')} value={edges.length} icon="route" tone="teal" />
        <StatCard label={t('admin.home.collectors')} value={collectors.length} icon="user" tone="orange" />
        <StatCard label={t('admin.home.orders')} value={tiffins.length} icon="tiffin" tone="plain" />
      </section>

      <section className="grid grid--side">
        <div className="card">
          <div className="card__header">
            <h2>{t('admin.home.network_preview')}</h2>
            <Link className="home-inline-link" to="/map-setup">{t('maps.manage_network')} <Icon name="arrow" size={16} /></Link>
          </div>
          <div className="home-network__map">
            {GOOGLE_MAPS_CONFIGURED && locations.some((location) => location.latitude != null && location.longitude != null)
              ? <GoogleNetworkMap locations={locations} edges={edges} showSearch={false} height={320} />
              : <><NetworkMap locations={locations} edges={edges} labelMode="all" /><MapLegend /></>}
          </div>
        </div>
        <section className="card">
          <div className="card__header">
            <h2>{t('admin.home.latest_run')}</h2>
            {latestResult && <Link className="home-inline-link" to="/run-history">{t('admin.home.history_title')} <Icon name="arrow" size={16} /></Link>}
          </div>
          {latestResultError ? (
            <p className="text-danger" role="alert">{t('admin.home.latest_error', { error: latestResultError })}</p>
          ) : latestResult ? (
            <>
              <p className="muted">{t('Run')} #{latestResult.run_id} · {formatDateTime(latestResult.created_at, language)}</p>
              <dl className="kv kv--grid">
                <div><dt>{t('Total travel time')}</dt><dd>{formatMinutes(latestResult.summary.optimized_time, language)}</dd></div>
                <div><dt>{t('Collectors')}</dt><dd>{latestResult.summary.collectors_used}</dd></div>
                <div><dt>{t('Tiffins assigned')}</dt><dd>{latestResult.summary.tiffins_assigned}</dd></div>
                <div><dt>{t('Deadline warnings')}</dt><dd>{latestResult.warnings.length}</dd></div>
              </dl>
            </>
          ) : (
            <p className="muted">{t('admin.home.no_runs')}</p>
          )}
        </section>
      </section>

      <section className="card" aria-labelledby="admin-home-actions">
        <div className="card__header">
          <h2 id="admin-home-actions">{t('admin.home.manage_title')}</h2>
          <p className="muted">{t('admin.home.manage_text')}</p>
        </div>
        <div className="admin-dashboard__links">
          {ADMIN_LINKS.map((item) => (
            <Link className="admin-dashboard__link" key={item.to} to={item.to}>
              <span className="admin-dashboard__link-icon"><Icon name={item.icon} size={20} /></span>
              <span>
                <strong>{t(item.title)}</strong>
                <small>{t(item.text)}</small>
              </span>
              <Icon name="arrow" size={17} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
