import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import LeafletMap from './LeafletMapLoader';
import Button from '../common/Button';
import EmptyState from '../common/EmptyState';
import LoadingState from '../common/LoadingState';
import StatusBadge from '../common/StatusBadge';
import { getNetworkSubmissions, reviewNetworkSubmission, submitNetworkSubmission } from '../../services/networkSubmissionService';
import { isGreaterMumbaiLocation, OUTSIDE_GREATER_MUMBAI_MESSAGE } from '../../../shared/greaterMumbaiServiceArea.js';
import { geocodeGreaterMumbaiAddress } from '../../services/geocodingService';

const EMPTY_FORM = {
  submission_type: 'ADDRESS',
  name: '',
  location_type: 'HOME',
  address: '',
  latitude: '',
  longitude: '',
  location_id: '',
  connection_id: '',
  details: '',
};

const NEW_LOCATION_TYPES = ['ADDRESS', 'MISSING_LOCATION'];
const GEOCODE_DEBOUNCE_MS = 900;

export default function NetworkSubmissions() {
  const { t } = useLanguage();
  const { roles } = useAuth();
  const { locations, edges, refresh } = useAppData();
  const { showToast } = useToast();
  const isAdmin = roles.includes('ADMIN');
  const isCollector = roles.includes('COLLECTOR');
  const [submissions, setSubmissions] = useState([]);
  const [values, setValues] = useState(() => isCollector ? { ...EMPTY_FORM, submission_type: 'MISSING_LOCATION' } : EMPTY_FORM);
  const [reviewNotes, setReviewNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  // Address -> coordinates lookup state; coordinates are resolved automatically, never typed.
  const [geocode, setGeocode] = useState({ status: 'idle', message: '' });
  const resolvedAddressRef = useRef('');
  const geocodeControllerRef = useRef(null);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSubmissions(await getNetworkSubmissions({ mine: !isAdmin }));
    } catch (loadError) {
      setError(loadError.message || t('Could not load network submissions.'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, t]);

  useEffect(() => { loadSubmissions(); }, [loadSubmissions]);

  const typeOptions = useMemo(() => (
    isCollector
      ? [
          ['MISSING_LOCATION', 'Report a missing location'],
          ['INCORRECT_ADDRESS', 'Report an incorrect address'],
          ['INACCESSIBLE_CONNECTION', 'Report an inaccessible connection'],
        ]
      : [['ADDRESS', 'Submit a new delivery address']]
  ), [isCollector]);

  const setField = (name, value) => {
    setValues((current) => (name === 'address' && value.trim() !== resolvedAddressRef.current
      ? { ...current, address: value, latitude: '', longitude: '' }
      : { ...current, [name]: value }));
    setFieldError('');
  };

  const resolveAddress = useCallback(async (address) => {
    geocodeControllerRef.current?.abort();
    const controller = new AbortController();
    geocodeControllerRef.current = controller;
    setGeocode({ status: 'loading', message: '' });
    try {
      const match = await geocodeGreaterMumbaiAddress(address, { signal: controller.signal });
      if (controller.signal.aborted) return null;
      resolvedAddressRef.current = address.trim();
      setValues((current) => (current.address.trim() === address.trim()
        ? { ...current, latitude: String(match.latitude), longitude: String(match.longitude) }
        : current));
      setGeocode({ status: 'ready', message: '' });
      return match;
    } catch (lookupError) {
      if (controller.signal.aborted) return null;
      setGeocode({ status: 'error', message: lookupError.message });
      return null;
    }
  }, []);

  const needsAddressLookup = NEW_LOCATION_TYPES.includes(values.submission_type) || values.submission_type === 'INCORRECT_ADDRESS';
  useEffect(() => {
    const address = values.address.trim();
    if (!needsAddressLookup || address.length < 3 || address === resolvedAddressRef.current) {
      if (!address) setGeocode({ status: 'idle', message: '' });
      return undefined;
    }
    const timer = setTimeout(() => { resolveAddress(address); }, GEOCODE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [values.address, needsAddressLookup, resolveAddress]);

  useEffect(() => () => geocodeControllerRef.current?.abort(), []);

  const handleMapPick = ({ latitude, longitude, name, address }) => {
    geocodeControllerRef.current?.abort();
    setGeocode({ status: 'ready', message: '' });
    setValues((current) => {
      resolvedAddressRef.current = (address || current.address).trim();
      return {
      ...current,
      latitude: String(latitude),
      longitude: String(longitude),
      name: current.name || name || '',
      address: address || current.address,
      };
    });
    setFieldError('');
  };

  const rejectMapPick = (message) => setFieldError(t(message));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const newLocation = NEW_LOCATION_TYPES.includes(values.submission_type);
    if (newLocation && (!values.name.trim() || !values.address.trim())) {
      setFieldError(t('Enter a location name and address.'));
      return;
    }
    let resolved = { latitude: values.latitude, longitude: values.longitude };
    if (newLocation && (resolved.latitude === '' || resolved.longitude === '')) {
      const match = await resolveAddress(values.address);
      if (!match) {
        setFieldError(t('We could not find this address in Greater Mumbai. Please refine it and try again.'));
        return;
      }
      resolved = { latitude: String(match.latitude), longitude: String(match.longitude) };
    }
    const submitValues = { ...values, ...resolved };
    if (newLocation && (
      !Number.isFinite(Number(submitValues.latitude)) || Number(submitValues.latitude) < -90 || Number(submitValues.latitude) > 90
      || !Number.isFinite(Number(submitValues.longitude)) || Number(submitValues.longitude) < -180 || Number(submitValues.longitude) > 180
    )) {
      setFieldError(t('Enter valid latitude and longitude coordinates.'));
      return;
    }
    if (newLocation && !isGreaterMumbaiLocation({ latitude: submitValues.latitude, longitude: submitValues.longitude })) {
      setFieldError(t(OUTSIDE_GREATER_MUMBAI_MESSAGE));
      return;
    }
    if (values.submission_type === 'INCORRECT_ADDRESS' && (!values.location_id || !values.address.trim())) {
      setFieldError(t('Select a saved location and enter its corrected address.'));
      return;
    }
    const hasLatitude = submitValues.latitude !== '';
    const hasLongitude = submitValues.longitude !== '';
    if (values.submission_type === 'INCORRECT_ADDRESS' && hasLatitude !== hasLongitude) {
      setFieldError(t('Enter both latitude and longitude, or leave both empty.'));
      return;
    }
    if (values.submission_type === 'INCORRECT_ADDRESS' && hasLatitude && (
      !Number.isFinite(Number(submitValues.latitude)) || Number(submitValues.latitude) < -90 || Number(submitValues.latitude) > 90
      || !Number.isFinite(Number(submitValues.longitude)) || Number(submitValues.longitude) < -180 || Number(submitValues.longitude) > 180
    )) {
      setFieldError(t('Enter valid latitude and longitude coordinates.'));
      return;
    }
    if (values.submission_type === 'INCORRECT_ADDRESS' && hasLatitude
      && !isGreaterMumbaiLocation({ latitude: submitValues.latitude, longitude: submitValues.longitude })) {
      setFieldError(t(OUTSIDE_GREATER_MUMBAI_MESSAGE));
      return;
    }
    if (values.submission_type === 'INACCESSIBLE_CONNECTION' && !values.connection_id) {
      setFieldError(t('Select the connection to report.'));
      return;
    }

    const payload = {
      submission_type: values.submission_type,
      ...(newLocation ? {
        name: values.name.trim(),
        location_type: values.location_type,
        address: values.address.trim(),
        latitude: Number(submitValues.latitude),
        longitude: Number(submitValues.longitude),
      } : {}),
      ...(values.submission_type === 'INCORRECT_ADDRESS' ? {
        location_id: Number(values.location_id),
        address: values.address.trim(),
        latitude: submitValues.latitude === '' ? null : Number(submitValues.latitude),
        longitude: submitValues.longitude === '' ? null : Number(submitValues.longitude),
      } : {}),
      ...(values.submission_type === 'INACCESSIBLE_CONNECTION' ? {
        connection_id: Number(values.connection_id),
        details: values.details.trim() || null,
      } : {}),
      ...(values.submission_type !== 'INACCESSIBLE_CONNECTION' ? { details: values.details.trim() || null } : {}),
    };

    setSaving(true);
    setError('');
    try {
      await submitNetworkSubmission(payload);
      const submittedAddress = values.submission_type === 'ADDRESS';
      setValues(isCollector ? { ...EMPTY_FORM, submission_type: 'MISSING_LOCATION' } : EMPTY_FORM);
      resolvedAddressRef.current = '';
      setGeocode({ status: 'idle', message: '' });
      if (submittedAddress) {
        try {
          await refresh('locations');
        } catch (refreshError) {
          setError(t('Address saved, but the delivery network could not be refreshed: {error}', {
            error: refreshError.message || String(refreshError),
          }));
          return;
        }
      } else {
        await loadSubmissions();
      }
      showToast(t(submittedAddress ? 'Delivery address added to the network.' : 'Your report was sent for administrator review.'));
    } catch (submitError) {
      setError(submitError.message || t('Could not submit this report.'));
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (submission, decision) => {
    if (decision === 'APPROVED') {
      if (['ADDRESS', 'MISSING_LOCATION'].includes(submission.submission_type)
        && !isGreaterMumbaiLocation(submission)) {
        setError(t(OUTSIDE_GREATER_MUMBAI_MESSAGE));
        return;
      }
      if (submission.submission_type === 'INCORRECT_ADDRESS') {
        const savedLocation = locations.find((location) => Number(location.id) === Number(submission.location_id));
        if (!isGreaterMumbaiLocation(savedLocation)
          || (submission.latitude != null && !isGreaterMumbaiLocation(submission))) {
          setError(t(OUTSIDE_GREATER_MUMBAI_MESSAGE));
          return;
        }
      }
      if (submission.submission_type === 'INACCESSIBLE_CONNECTION') {
        const connection = edges.find((edge) => Number(edge.id) === Number(submission.connection_id));
        const endpoints = connection && [connection.from_id, connection.to_id].map((id) => locations.find((location) => Number(location.id) === Number(id)));
        if (!endpoints?.every(isGreaterMumbaiLocation)) {
          setError(t(OUTSIDE_GREATER_MUMBAI_MESSAGE));
          return;
        }
      }
    }
    setSaving(true);
    setError('');
    try {
      await reviewNetworkSubmission(submission.id, decision, reviewNotes[submission.id] ?? '');
      await loadSubmissions();
      await refresh('locations', 'edges');
      showToast(t(decision === 'APPROVED' ? 'Submission approved.' : 'Submission rejected.'));
    } catch (reviewError) {
      setError(reviewError.message || t('Could not review this submission.'));
    } finally {
      setSaving(false);
    }
  };

  if (isAdmin) {
    const pending = submissions.filter((submission) => submission.status === 'PENDING');
    return (
      <section className="card network-submissions">
        <div className="card__header">
          <div>
            <h2>{t('Location reports')}</h2>
            <p className="muted">{t('Approve verified submissions before they change the master delivery network.')}</p>
          </div>
          <span className="muted">{pending.length} {t('pending')}</span>
        </div>
        {error && <p className="text-danger" role="alert">{error}</p>}
        {loading ? <LoadingState message={t('Loading location reports…')} /> : error ? null : pending.length ? (
          <div className="network-submissions__list">
            {pending.map((submission) => {
              const location = locations.find((item) => item.id === submission.location_id);
              const edge = edges.find((item) => item.id === submission.connection_id);
              const summary = submission.name
                || location?.name
                || (edge ? `${locations.find((item) => item.id === edge.from_id)?.name ?? edge.from_id} – ${locations.find((item) => item.id === edge.to_id)?.name ?? edge.to_id}` : '');
              return (
                <article className="network-submissions__item" key={submission.id}>
                  <div className="network-submissions__title">
                    <StatusBadge status={submission.submission_type} label={t(submission.submission_type.replaceAll('_', ' '))} />
                    <h3>{summary || t('Network report #{id}', { id: submission.id })}</h3>
                    <span className="muted">{new Date(submission.submitted_at).toLocaleString()}</span>
                  </div>
                  {submission.address && <p>{submission.address}</p>}
                  {submission.details && <p>{submission.details}</p>}
                  {submission.latitude != null && <p className="muted">{submission.latitude}, {submission.longitude}</p>}
                  <label>
                    {t('Review note')}
                    <input
                      type="text"
                      value={reviewNotes[submission.id] ?? ''}
                      onChange={(event) => setReviewNotes((current) => ({ ...current, [submission.id]: event.target.value }))}
                    />
                  </label>
                  <div className="form__actions">
                    <Button type="button" icon="check" loading={saving} onClick={() => handleReview(submission, 'APPROVED')}>{t('Approve')}</Button>
                    <Button type="button" variant="secondary" loading={saving} onClick={() => handleReview(submission, 'REJECTED')}>{t('Reject')}</Button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : <EmptyState icon="check" title={t('No pending reports')} message={t('New collector network reports will appear here.')} />}
      </section>
    );
  }

  const newLocation = NEW_LOCATION_TYPES.includes(values.submission_type);
  const needsLocation = newLocation || values.submission_type === 'INCORRECT_ADDRESS';

  return (
    <section className="card network-submissions">
      <div className="card__header">
        <div>
          <h2>{t(isCollector ? 'Report a network issue' : 'Submit a delivery address')}</h2>
          <p className="muted">{t(isCollector
            ? 'An administrator must verify submissions before they change the delivery network.'
            : 'New delivery addresses are added to the network immediately.')}</p>
          {!isCollector && <a className="maps-text-link" href="#saved-map">{t('View Saved Map →')}</a>}
        </div>
      </div>
      <form className="form" onSubmit={handleSubmit}>
        {error && <p className="text-danger" role="alert">{error}</p>}
        {isCollector && (
          <label>
            {t('Report type')}
            <select value={values.submission_type} onChange={(event) => setField('submission_type', event.target.value)}>
              {typeOptions.map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}
            </select>
          </label>
        )}
        {newLocation && (
          <>
            <div className="form__row">
              <label>{t('Location name')}<input value={values.name} onChange={(event) => setField('name', event.target.value)} required /></label>
              <label>{t('Location type')}
                <select value={values.location_type} onChange={(event) => setField('location_type', event.target.value)}>
                  <option value="HOME">{t('Home')}</option>
                  {values.submission_type === 'MISSING_LOCATION' && <option value="STATION">{t('Station / transfer point')}</option>}
                  <option value="OFFICE">{t('Office')}</option>
                </select>
              </label>
            </div>
            <label>{t('Address')}<input value={values.address} onChange={(event) => setField('address', event.target.value)} required /></label>
          </>
        )}
        {values.submission_type === 'INCORRECT_ADDRESS' && (
          <>
            <label>{t('Saved location')}
              <select value={values.location_id} onChange={(event) => setField('location_id', event.target.value)} required>
                <option value="">{t('Choose a location')}</option>
                {locations.filter(isGreaterMumbaiLocation).map((location) => <option value={location.id} key={location.id}>{location.name}</option>)}
              </select>
            </label>
            <label>{t('Corrected address')}<input value={values.address} onChange={(event) => setField('address', event.target.value)} required /></label>
          </>
        )}
        {values.submission_type === 'INACCESSIBLE_CONNECTION' && (
          <>
            <label>{t('Connection')}
              <select value={values.connection_id} onChange={(event) => setField('connection_id', event.target.value)} required>
                <option value="">{t('Choose a connection')}</option>
                {edges.map((edge) => (
                  <option value={edge.id} key={edge.id}>
                    {locations.find((location) => location.id === edge.from_id)?.name ?? edge.from_id}
                    {' – '}
                    {locations.find((location) => location.id === edge.to_id)?.name ?? edge.to_id}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {needsLocation && (
          <>
            {geocode.status === 'loading' && <p className="muted" role="status">{t('Finding this address on the map…')}</p>}
            {geocode.status === 'ready' && values.latitude !== '' && <p className="muted" role="status">{t('Address found and pinned on the map.')}</p>}
            {geocode.status === 'error' && <p className="text-danger" role="alert">{t(geocode.message)}</p>}
            <LeafletMap
              locations={locations}
              selectedCoordinates={values.latitude !== '' && values.longitude !== '' ? { latitude: Number(values.latitude), longitude: Number(values.longitude) } : null}
              onMapPick={handleMapPick}
              onMapPickRejected={rejectMapPick}
              height={260}
              className="network-submissions__picker"
            />
          </>
        )}
        {!newLocation && (
          <label>{t('Details')}<textarea rows="3" value={values.details} onChange={(event) => setField('details', event.target.value)} /></label>
        )}
        {fieldError && <p className="text-danger" role="alert">{fieldError}</p>}
        <Button type="submit" icon="plus" loading={saving}>{t(isCollector ? 'Send for review' : 'Add address')}</Button>
      </form>

      <div className="network-submissions__history">
        <h3>{t('Your submissions')}</h3>
        {loading ? <LoadingState message={t('Loading submissions…')} /> : submissions.length ? (
          <ul>
            {submissions.map((submission) => (
              <li key={submission.id}>
                <span>{t(submission.submission_type.replaceAll('_', ' '))}: {submission.name || submission.address || t('Network report #{id}', { id: submission.id })}</span>
                <StatusBadge status={submission.status} />
              </li>
            ))}
          </ul>
        ) : error ? null : <p className="muted">{t('You have not submitted any reports yet.')}</p>}
      </div>
    </section>
  );
}
