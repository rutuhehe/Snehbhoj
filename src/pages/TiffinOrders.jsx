import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import useLocationLookup from '../hooks/useLocationLookup';
import PageLayout from '../components/layout/PageLayout';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import TiffinForm from '../components/tiffins/TiffinForm';
import TiffinTable from '../components/tiffins/TiffinTable';
import Icon from '../components/common/Icon';
import { addTiffin, assignTiffin, updateTiffin, deleteTiffin } from '../services/tiffinService';
import { tiffinLabel } from '../utils/format';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'PICKED_UP', label: 'Picked up' },
  { value: 'IN_TRANSIT', label: 'In transit' },
  { value: 'DELIVERED', label: 'Delivered' },
];

const ORDER_INFORMATION = [
  { icon: 'pickup', text: 'orders.information.pickup' },
  { icon: 'dropoff', text: 'orders.information.delivery' },
  { icon: 'history', text: 'orders.information.return' },
];

export default function TiffinOrders() {
  const { language, t } = useLanguage();
  const { roles } = useAuth();
  const isAdmin = roles.includes('ADMIN');
  const isCollector = roles.includes('COLLECTOR');
  const { locations, tiffins, collectors, refresh } = useAppData();
  const { showToast } = useToast();
  const { locationById, locationName } = useLocationLookup();

  useEffect(() => {
    let active = true;
    refresh('locations').catch((error) => {
      if (active) showToast(error.message || t('Could not load locations.'), 'error');
    });
    return () => { active = false; };
  }, [refresh, showToast, t]);

  const [filter, setFilter] = useState('ALL');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [progressingOrderId, setProgressingOrderId] = useState(null);

  const visible = filter === 'ALL' ? tiffins : tiffins.filter((t) => t.status === filter);
  const countOf = (status) => (status === 'ALL' ? tiffins.length : tiffins.filter((t) => t.status === status).length);

  const handleAdd = async (payload) => {
    await addTiffin(payload);
    await refresh('tiffins');
    showToast(t('Tiffin order added.'));
  };
  const handleEdit = async (payload) => {
    await updateTiffin(editing.id, payload);
    await refresh('tiffins');
    showToast(t('{id} updated.', { id: tiffinLabel(editing.id) }));
    setEditing(null);
  };
  const handleDelete = async () => {
    try {
      await deleteTiffin(deleting.id);
      await refresh('tiffins');
      showToast(t('{id} deleted.', { id: tiffinLabel(deleting.id) }));
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setDeleting(null);
    }
  };
  const handleAssign = async (order, collectorId) => {
    try {
      await assignTiffin(order.id, collectorId || null);
      await refresh('tiffins');
      showToast(collectorId ? t('Tiffin assigned.') : t('Tiffin unassigned.'));
    } catch (error) {
      showToast(error.message, 'error');
    }
  };
  const handleProgress = async (order) => {
    const nextStatus = {
      PENDING: 'ASSIGNED',
      ASSIGNED: 'PICKED_UP',
      PICKED_UP: 'IN_TRANSIT',
      IN_TRANSIT: 'DELIVERED',
    }[order.status];
    if (!nextStatus || progressingOrderId != null) return;
    setProgressingOrderId(order.id);
    try {
      await updateTiffin(order.id, { status: nextStatus });
      await refresh('tiffins');
      const statusLabel = {
        ASSIGNED: 'Assigned',
        PICKED_UP: 'Picked up',
        IN_TRANSIT: 'In transit',
        DELIVERED: 'Delivered',
      }[nextStatus];
      showToast(t('Tiffin status updated to {status}.', { status: t(statusLabel) }));
    } catch (error) {
      showToast(error.message || t('Could not update tiffin status.'), 'error');
    } finally {
      setProgressingOrderId(null);
    }
  };

  return (
    <div className="orders-page">
      <header className="orders-hero" lang={language}>
        <p className="campaign-eyebrow">{t('home.hero.eyebrow')}</p>
        <h1>{t('orders.page.title')}</h1>
        <p className="orders-hero__subtitle">{t('orders.page.subtitle')}</p>
      </header>

      <p className="orders-introduction">{t('orders.introduction')}</p>

      <section className="order-request" aria-labelledby="order-request-title">
        <div className="orders-section-heading">
          <p className="campaign-eyebrow">{t('orders.navigation.title')}</p>
          <h2 id="order-request-title">{t('orders.request.title')}</h2>
          <p>{t('orders.request.description')}</p>
        </div>
        {!isCollector && !isAdmin && (
          <div className="order-request__form">
            <p>{t('Choose a pickup home and delivery office. Newly submitted addresses are available immediately.')}</p>
            <TiffinForm locations={locations} locationById={locationById} onSubmit={handleAdd} submitLabel="Place tiffin order" />
            <Link className="home-inline-link" to="/maps">{t('Submit a new delivery address')}</Link>
          </div>
        )}
      </section>

      <section className="orders-information" aria-labelledby="orders-information-title">
        <div className="orders-section-heading">
          <h2 id="orders-information-title">{t('orders.information.title')}</h2>
        </div>
        <div className="orders-information__grid">
          {ORDER_INFORMATION.map((item) => (
            <article className="orders-information__card" key={item.text}>
              <span className="orders-information__icon"><Icon name={item.icon} size={24} /></span>
              <p>{t(item.text)}</p>
            </article>
          ))}
        </div>
      </section>

      <nav className="orders-navigation" aria-label={t('orders.navigation.title')}>
        <h2>{t('orders.navigation.title')}</h2>
        <div>
          {isAdmin && <>
            <Link className="orders-button orders-button--primary" to="/map-setup"><Icon name="map" size={18} /> {t('orders.navigation.map')}</Link>
            <Link className="orders-button orders-button--secondary" to="/route-results"><Icon name="route" size={18} /> {t('orders.navigation.routes')}</Link>
          </>}
        </div>
      </nav>

      <details className="orders-manager" open={!isAdmin && !isCollector}>
        <summary>
          <span>
            <strong>{t('orders.manager.title')}</strong>
            <small>{t('orders.manager.description')}</small>
          </span>
          <Icon name="chevronDown" size={20} />
        </summary>
        <div className="orders-manager__content">
          <PageLayout hideHeader>
            <div className="grid">
              <section className="card">
                <div className="card__header">
                  <h2>{t('Orders')}</h2>
                  <div className="chips" role="group" aria-label={t('Filter by status')}>
                    {FILTERS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        className={`chip ${filter === item.value ? 'is-active' : ''}`}
                        onClick={() => setFilter(item.value)}
                      >
                        {t(item.label)} <span>{countOf(item.value)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {visible.length ? (
                  <TiffinTable
                    tiffins={visible}
                    locationName={locationName}
                    collectors={collectors}
                    isAdmin={isAdmin}
                    onAssign={handleAssign}
                    onProgress={handleProgress}
                    progressingOrderId={progressingOrderId}
                    onEdit={setEditing}
                    onDelete={setDeleting}
                  />
                ) : (
                  <EmptyState
                    icon="tiffin"
                    title={tiffins.length ? 'No orders with this status' : 'No tiffin orders yet'}
                    message={tiffins.length ? 'Try another filter.' : 'Add an order with the form.'}
                  />
                )}
              </section>
            </div>

            {editing && (
              <Modal title={t('Edit {id}', { id: tiffinLabel(editing.id) })} onClose={() => setEditing(null)}>
                <TiffinForm
                  locations={locations}
                  locationById={locationById}
                  initialValues={editing}
                  onSubmit={handleEdit}
                  onCancel={() => setEditing(null)}
                  submitLabel="Save changes"
                />
              </Modal>
            )}
            {deleting && (
              <ConfirmDialog
                title="Delete tiffin order?"
                message={t('Delete {id} ({pickup} to {dest})? This cannot be undone.', {
                  id: tiffinLabel(deleting.id),
                  pickup: locationName(deleting.pickup_id),
                  dest: locationName(deleting.dest_id),
                })}
                onConfirm={handleDelete}
                onCancel={() => setDeleting(null)}
              />
            )}
          </PageLayout>
        </div>
      </details>
    </div>
  );
}
