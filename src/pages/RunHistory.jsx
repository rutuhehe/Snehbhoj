import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import useLocationLookup from '../hooks/useLocationLookup';
import PageLayout from '../components/layout/PageLayout';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import Banner from '../components/common/Banner';
import EmptyState from '../components/common/EmptyState';
import LoadingState from '../components/common/LoadingState';
import Avatar from '../components/common/Avatar';
import { getRuns, getRunDetails } from '../services/historyService';
import { formatDateTime, formatMinutes } from '../utils/format';
import { useLanguage } from '../context/LanguageContext';

export default function RunHistory() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const { setLatestResult } = useAppData();
  const { locationName } = useLocationLookup();

  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null); // { loading, error, run }
  const detailRequestRef = useRef(0);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRuns(await getRuns());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const openDetails = async (id) => {
    const requestId = ++detailRequestRef.current;
    setDetail({ loading: true });
    try {
      const run = await getRunDetails(id);
      if (requestId === detailRequestRef.current) setDetail({ run });
    } catch (err) {
      if (requestId === detailRequestRef.current) setDetail({ error: err.message });
    }
  };

  const closeDetails = () => {
    detailRequestRef.current += 1;
    setDetail(null);
  };

  const openInResults = () => {
    if (!detail?.run) return;
    setLatestResult(detail.run);
    navigate('/route-results');
  };

  return (
    <PageLayout title="Run History" description="Earlier optimisation runs and their totals.">
      {loading && <LoadingState message={t('Loading run history…')} variant="table" />}
      {error && (
        <Banner tone="error" title="Could not load run history" action={<Button size="sm" variant="secondary" onClick={loadRuns}>Retry</Button>}>
          {error}
        </Banner>
      )}

      {!loading && !error && (
        <section className="card">
          {runs.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('Run')}</th>
                    <th>{t('Date and time')}</th>
                    <th>{t('Tiffins')}</th>
                    <th>{t('Collectors')}</th>
                    <th>{t('Total travel time')}</th>
                    <th className="table__actions">{t('Details')}</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => (
                    <tr key={run.id}>
                      <td>
                        <strong>#{run.id}</strong>
                      </td>
                      <td>{formatDateTime(run.created_at, language)}</td>
                      <td>{run.tiffin_count}</td>
                      <td>{run.collector_count}</td>
                      <td>{formatMinutes(run.optimized_time, language)}</td>
                      <td className="table__actions">
                        <Button size="sm" variant="ghost" icon="eye" onClick={() => openDetails(run.id)}>
                          View details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon="history" title="No runs yet" message="Runs appear here after routes have been optimised." />
          )}
        </section>
      )}

      {detail && (
        <Modal
          title={detail.run ? t('Run #{id}', { id: detail.run.run_id }) : t('Run details')}
          wide
          onClose={closeDetails}
          footer={
            detail.run && detail.run.routes.length > 0 ? (
              <>
                <Button variant="secondary" onClick={closeDetails}>
                  Close
                </Button>
                <Button icon="route" onClick={openInResults}>
                  Open in Route Results
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={closeDetails}>
                Close
              </Button>
            )
          }
        >
          {detail.loading && <LoadingState message={t('Loading run…')} variant="table" />}
          {detail.error && <Banner tone="error">{detail.error}</Banner>}
          {detail.run && (
            <>
              <p className="muted">{formatDateTime(detail.run.created_at, language)}</p>
              <dl className="kv kv--grid">
                <div>
                  <dt>{t('Total travel time')}</dt>
                  <dd>{formatMinutes(detail.run.summary.optimized_time, language)}</dd>
                </div>
                <div>
                  <dt>{t('Deadline warnings')}</dt>
                  <dd className={detail.run.warnings.length ? 'text-warning' : ''}>{detail.run.warnings.length}</dd>
                </div>
              </dl>
              {detail.run.routes.length > 0 ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('Collector')}</th>
                        <th>{t('Start')}</th>
                        <th>{t('Tiffins')}</th>
                        <th>{t('Route time')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.run.routes.map((route) => (
                        <tr key={route.collector_id}>
                          <td>
                            <span className="person">
                              <Avatar id={route.collector_id} name={route.collector_name} size={28} />
                              {route.collector_name}
                            </span>
                          </td>
                          <td>{locationName(route.start_location_id)}</td>
                          <td>{route.tiffin_count}</td>
                          <td>{formatMinutes(route.total_time, language)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Banner tone="info">Per-collector route detail is not stored for this run (summary figures only).</Banner>
              )}
            </>
          )}
        </Modal>
      )}
    </PageLayout>
  );
}
