import { useEffect, useMemo, useState } from 'react';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import useLocationLookup from '../hooks/useLocationLookup';
import PageLayout from '../components/layout/PageLayout';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import CollectorForm from '../components/collectors/CollectorForm';
import CollectorTable from '../components/collectors/CollectorTable';
import { addCollector, updateCollector, deleteCollector, getLinkableCollectorProfiles, linkCollectorProfile } from '../services/collectorService';
import { getCollectorApplications, reviewCollectorApplication } from '../services/collectorApplicationService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { isGreaterMumbaiLocation } from '../../shared/greaterMumbaiServiceArea.js';

export default function Collectors() {
  const { t } = useLanguage();
  const { roles } = useAuth();
  const [applications, setApplications] = useState([]);
  const [applicationError, setApplicationError] = useState('');
  const [reviewingId, setReviewingId] = useState(null);
  const [approval, setApproval] = useState({});
  const [linkableProfiles, setLinkableProfiles] = useState([]);
  const [linkChoice, setLinkChoice] = useState({ collectorId: '', profileId: '' });
  const { locations, collectors, latestResult, refresh } = useAppData();
  const { showToast } = useToast();
  const { locationById, locationName } = useLocationLookup();

  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const loadApplications = async () => {
    try {
      setApplications(await getCollectorApplications());
      setApplicationError('');
    } catch (error) {
      setApplicationError(error.message);
    }
  };

  useEffect(() => { loadApplications(); }, []);
  useEffect(() => {
    if (!roles.includes('ADMIN')) return;
    getLinkableCollectorProfiles().then(setLinkableProfiles).catch((error) => setApplicationError(error.message));
  }, [roles.join('|')]);

  const linkProfile = async () => {
    try {
      await linkCollectorProfile(linkChoice.collectorId, linkChoice.profileId);
      await Promise.all([refresh('collectors'), loadApplications()]);
      setLinkableProfiles(await getLinkableCollectorProfiles());
      setLinkChoice({ collectorId: '', profileId: '' });
      showToast(t('Collector account linked.'));
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const eligibleStartLocations = locations.filter(isGreaterMumbaiLocation);

  const reviewApplication = async (application, decision) => {
    const values = approval[application.id] ?? {};
    const startLocationId = Number(values.startLocationId || eligibleStartLocations[0]?.id);
    if (decision === 'APPROVED'
      && !eligibleStartLocations.some((location) => Number(location.id) === startLocationId)) {
      showToast(t('Choose a valid Greater Mumbai starting location before approving.'), 'error');
      return;
    }

    setReviewingId(application.id);
    try {
      await reviewCollectorApplication({
        applicationId: application.id,
        decision,
        capacity: decision === 'APPROVED' ? Number(values.capacity || 20) : null,
        startLocationId: decision === 'APPROVED' ? startLocationId : null,
      });
      await Promise.all([loadApplications(), refresh('collectors')]);
      showToast(decision === 'APPROVED' ? t('Collector application approved.') : t('Collector application rejected.'));
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setReviewingId(null);
    }
  };

  // Tiffins per collector from the latest optimisation run (if any).
  const assignedCounts = useMemo(
    () => new Map((latestResult?.routes ?? []).map((route) => [route.collector_id, route.tiffin_count])),
    [latestResult],
  );

  const handleAdd = async (payload) => {
    await addCollector(payload);
    await refresh('collectors');
    showToast(t('Collector "{name}" added.', { name: payload.name }));
  };
  const handleEdit = async (payload) => {
    await updateCollector(editing.id, payload);
    await refresh('collectors');
    showToast(t('Collector "{name}" updated.', { name: payload.name }));
    setEditing(null);
  };
  const handleDelete = async () => {
    try {
      await deleteCollector(deleting.id);
      await refresh('collectors');
      showToast(t('Collector "{name}" deleted.', { name: deleting.name }));
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setDeleting(null);
    }
  };

  const totalCapacity = collectors.reduce((sum, c) => sum + c.capacity, 0);

  return (
    <PageLayout title="Collectors" description="The dabbawalas who collect and deliver tiffins, with how many they can carry.">
      <div className="grid grid--side">
        <section className="card">
          <div className="card__header">
            <h2>{t('Add collector')}</h2>
          </div>
          <CollectorForm locations={locations} locationById={locationById} onSubmit={handleAdd} />
        </section>

        <section className="card">
          <div className="card__header">
            <h2>{t('Team')}</h2>
            <span className="muted">{collectors.length} {t('collectors · capacity {capacity}', { capacity: totalCapacity })}</span>
          </div>
          {collectors.length ? (
            <CollectorTable
              collectors={collectors}
              locationName={locationName}
              assignedCounts={assignedCounts}
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          ) : (
            <EmptyState icon="user" title="No collectors yet" message="Add a collector with a capacity and a starting location." />
          )}
        </section>
      </div>

      {roles.includes('ADMIN') && <section className="card" style={{ marginTop: '1rem' }}>
        <div className="card__header"><h2>{t('Link a collector account')}</h2></div>
        <p className="muted">{t('Only verified Supabase Auth profiles can be linked. Pending applications must be reviewed below.')}</p>
        <div className="form__row">
          <label className="field">{t('Unlinked collector')}
            <select value={linkChoice.collectorId} onChange={(event) => setLinkChoice((current) => ({ ...current, collectorId: event.target.value }))}>
              <option value="">{t('Choose a collector')}</option>
              {collectors.filter((collector) => !collector.profile_id).map((collector) => <option key={collector.id} value={collector.id}>{collector.name}</option>)}
            </select>
          </label>
          <label className="field">{t('Verified profile')}
            <select value={linkChoice.profileId} onChange={(event) => setLinkChoice((current) => ({ ...current, profileId: event.target.value }))}>
              <option value="">{t('Choose a profile')}</option>
              {linkableProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.full_name} · {profile.role}</option>)}
            </select>
          </label>
          <Button disabled={!linkChoice.collectorId || !linkChoice.profileId} onClick={linkProfile}>{t('Link account')}</Button>
        </div>
      </section>}

      {roles.includes('ADMIN') && <section className="card" style={{ marginTop: '1rem' }}>
        <div className="card__header"><h2>{t('Collector applications')}</h2></div>
        {applicationError && <p role="alert" className="text-danger">{applicationError}</p>}
        {!applicationError && applications.filter((item) => item.status === 'PENDING').length === 0 && <p className="muted">{t('No pending applications.')}</p>}
        <div className="stack">
          {applications.filter((item) => item.status === 'PENDING').map((application) => {
            const values = approval[application.id] ?? { capacity: '20', startLocationId: eligibleStartLocations[0]?.id ?? '' };
            return <article className="card" key={application.id}>
              <div className="card__header">
                <div><strong>{application.applicant?.full_name ?? application.user_id}</strong><div className="muted">{application.applicant?.phone || t('No phone provided')}</div></div>
                <span className="muted">{new Date(application.submitted_at).toLocaleString()}</span>
              </div>
              <div className="form__row">
                <label className="field">{t('Capacity')}
                  <input type="number" min="1" value={values.capacity} onChange={(event) => setApproval((current) => ({ ...current, [application.id]: { ...values, capacity: event.target.value } }))} />
                </label>
                <label className="field">{t('Starting location')}
                  <select value={values.startLocationId} onChange={(event) => setApproval((current) => ({ ...current, [application.id]: { ...values, startLocationId: event.target.value } }))}>
                    {!eligibleStartLocations.length && <option value="">{t('No valid Greater Mumbai locations available')}</option>}
                    {eligibleStartLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
                  </select>
                </label>
              </div>
              <div className="form__actions">
                <Button disabled={reviewingId === application.id} variant="secondary" onClick={() => reviewApplication(application, 'REJECTED')}>{t('Reject')}</Button>
                <Button disabled={reviewingId === application.id || !eligibleStartLocations.length || Number(values.capacity) < 1} onClick={() => reviewApplication(application, 'APPROVED')}>{reviewingId === application.id ? t('Please wait…') : t('Approve')}</Button>
              </div>
            </article>;
          })}
        </div>
      </section>}

      {editing && (
        <Modal title={t('Edit {collector}', { collector: editing.name })} onClose={() => setEditing(null)}>
          <CollectorForm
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
          title="Delete collector?"
          message={t('Delete "{name}"? This cannot be undone.', { name: deleting.name })}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </PageLayout>
  );
}
