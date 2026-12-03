import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon';
import MapLegend from '../components/map/MapLegend';
import NetworkMap from '../components/map/NetworkMap';
import ImageTrail from '../components/dashboard/ImageTrail';
import GoogleNetworkMap from '../components/map/GoogleNetworkMap';
import waterfrontBanner from '../../images/Mumbai Dabbawala Waterfront Journey.png';
import { useAppData } from '../context/AppDataContext';
import { useLanguage } from '../context/LanguageContext';
import { GOOGLE_MAPS_CONFIGURED } from '../utils/googleMaps';

const HOW_STEPS = [
  { icon: 'pickup', title: 'home.step.pickup.title', text: 'home.step.pickup.text' },
  { icon: 'tiffin', title: 'home.step.sorting.title', text: 'home.step.sorting.text' },
  { icon: 'train', title: 'home.step.transport.title', text: 'home.step.transport.text' },
  { icon: 'dropoff', title: 'home.step.delivery.title', text: 'home.step.delivery.text' },
  { icon: 'history', title: 'home.step.return.title', text: 'home.step.return.text' },
];

const SERVICES = [
  { icon: 'tiffin', title: 'home.service.delivery.title', text: 'home.service.delivery.text', to: '/tiffin-orders' },
  { icon: 'map', title: 'home.service.mapping.title', text: 'home.service.mapping.text', to: '/maps' },
  { icon: 'history', title: 'home.service.tracking.title', text: 'home.service.tracking.text', to: '/tiffin-orders' },
];

const REASONS = [
  { icon: 'clock', key: 'home.reason.reliable' },
  { icon: 'map', key: 'home.reason.network' },
  { icon: 'train', key: 'home.reason.local' },
  { icon: 'user', key: 'home.reason.teamwork' },
  { icon: 'tiffin', key: 'home.reason.homemade' },
];

const SAMPLE_EDGES = [
  { id: 'sample-1', from_id: 1, to_id: 2, time_min: 8, mode: 'CYCLE', blocked: false },
  { id: 'sample-2', from_id: 2, to_id: 3, time_min: 16, mode: 'TRAIN', blocked: false },
  { id: 'sample-3', from_id: 3, to_id: 4, time_min: 9, mode: 'CYCLE', blocked: false },
];

function SectionHeading({ id, eyebrow, title, description, centered = false }) {
  const { t } = useLanguage();

  return (
    <div className={`home-section-heading${centered ? ' home-section-heading--center' : ''}`}>
      <p className="campaign-eyebrow">{t(eyebrow)}</p>
      <h2 id={id}>{t(title)}</h2>
      {description && <p>{t(description)}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { t } = useLanguage();
  const { locations, edges, status, loadError } = useAppData();
  const hasNetwork = status === 'ready' && locations.length > 0;
  const previewLocations = hasNetwork
    ? locations
    : [
        { id: 1, name: t('home.network.sample_home'), type: 'HOME', x: 120, y: 430 },
        { id: 2, name: t('home.network.sample_station'), type: 'STATION', x: 340, y: 310 },
        { id: 3, name: t('home.network.sample_transfer'), type: 'STATION', x: 575, y: 225 },
        { id: 4, name: t('home.network.sample_office'), type: 'OFFICE', x: 790, y: 120 },
      ];
  const previewEdges = hasNetwork ? edges : SAMPLE_EDGES;

  return (
    <div className="home-page">
      <section className="home-hero home-reveal" aria-labelledby="home-hero-title">
        <div className="home-hero__copy">
          <p className="campaign-eyebrow">{t('home.hero.eyebrow')}</p>
          <h1 id="home-hero-title" lang="hi">आपका भरोसा, हमारी सेवा</h1>
          <p className="home-hero__subtitle">{t('home.hero.subtitle')}</p>
          <div className="home-hero__actions">
            <Link className="home-button home-button--primary" to="/tiffin-orders">
              {t('home.hero.order')}
              <Icon name="arrow" size={18} />
            </Link>
            <Link className="home-button home-button--secondary" to="/maps">
              {t('nav.map')}
            </Link>
          </div>
          <div className="home-hero__heritage">
            <span aria-hidden="true">1890</span>
            <p>{t('home.hero.heritage')}</p>
          </div>
        </div>
        <figure className="home-hero__image">
          <img
            src={waterfrontBanner}
            alt="A Mumbai Dabbawala cycling with tiffins along the waterfront"
            fetchPriority="high"
          />
        </figure>
        <span className="home-hero__seal" aria-hidden="true">मुंबई की रफ़्तार</span>
      </section>

      <section className="home-about home-reveal" aria-labelledby="home-about-title">
        <figure className="home-about__image">
          <img
            src="/images/dabbawala-about.png"
            alt="A Dabbawala carrying tiffins through Mumbai by bicycle"
            loading="lazy"
          />
        </figure>
        <div className="home-about__copy">
          <SectionHeading
            id="home-about-title"
            eyebrow="home.about.eyebrow"
            title="home.about.title"
            description="home.about.text"
          />
          <Link className="home-inline-link" to="/about-us">
            {t('home.about.link')} <Icon name="arrow" size={17} />
          </Link>
        </div>
      </section>

      <ImageTrail />

      <section className="home-section home-reveal" aria-labelledby="home-how-title">
        <SectionHeading
          id="home-how-title"
          eyebrow="home.how.eyebrow"
          title="home.how.title"
          description="home.how.text"
          centered
        />
        <div className="home-steps">
          {HOW_STEPS.map((step, index) => (
            <article className={`home-step home-step--${index + 1}`} key={step.title}>
              <span className="home-step__number">0{index + 1}</span>
              <span className="home-step__icon"><Icon name={step.icon} size={27} /></span>
              <h3>{t(step.title)}</h3>
              <p>{t(step.text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-section home-services home-reveal" aria-labelledby="home-services-title">
        <SectionHeading
          id="home-services-title"
          eyebrow="home.services.eyebrow"
          title="home.services.title"
          description="home.services.text"
          centered
        />
        <div className="home-services__grid">
          {SERVICES.map((service) => (
            <Link className="home-service" key={service.title} to={service.to}>
              <span className="home-service__icon"><Icon name={service.icon} size={25} /></span>
              <h3>{t(service.title)}</h3>
              <p>{t(service.text)}</p>
              <span className="home-service__link">
                {t('home.services.open')} <Icon name="arrow" size={16} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-network home-reveal" aria-labelledby="home-network-title">
        <div className="home-network__intro">
          <SectionHeading
            id="home-network-title"
            eyebrow="home.network.eyebrow"
            title="home.network.title"
            description="home.network.text"
          />
          <p className="home-network__note" role={status === 'error' && !hasNetwork ? 'alert' : undefined}>
            {hasNetwork
              ? t('home.network.note')
              : status === 'error'
                ? t('home.network.error', { error: loadError })
                : t('home.network.sample_note')}
          </p>
          <Link className="home-button home-button--primary" to="/maps">
            {t('home.network.link')} <Icon name="arrow" size={18} />
          </Link>
        </div>
        <div className="home-network__map">
          <div className="home-network__map-heading">
            <span><Icon name="map" size={18} /> {t('home.network.map_label')}</span>
            <span className="home-network__status">
              {hasNetwork ? t('home.network.illustrative') : t('home.network.sample_label')}
            </span>
          </div>
          {GOOGLE_MAPS_CONFIGURED && previewLocations.some((location) => location.latitude != null && location.longitude != null)
            ? <GoogleNetworkMap locations={previewLocations} edges={previewEdges} showSearch={false} height={320} />
            : <NetworkMap locations={previewLocations} edges={previewEdges} labelMode="all" />}
          <MapLegend />
        </div>
      </section>

      <section className="home-section home-reasons home-reveal" aria-labelledby="home-reasons-title">
        <SectionHeading
          id="home-reasons-title"
          eyebrow="home.reasons.eyebrow"
          title="home.reasons.title"
          description="home.reasons.text"
          centered
        />
        <div className="home-reasons__grid">
          {REASONS.map((reason) => (
            <div className="home-reason" key={reason.key}>
              <span><Icon name={reason.icon} size={21} /></span>
              <p>{t(reason.key)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="home-cta home-reveal" aria-labelledby="home-cta-title">
        <div>
          <p className="campaign-eyebrow">{t('home.cta.eyebrow')}</p>
          <h2 id="home-cta-title">{t('home.cta.title')}</h2>
          <p>{t('home.cta.text')}</p>
        </div>
        <div className="home-cta__actions">
          <Link className="home-button home-button--light" to="/tiffin-orders">
            {t('home.cta.start')} <Icon name="arrow" size={18} />
          </Link>
        </div>
      </section>
    </div>
  );
}
