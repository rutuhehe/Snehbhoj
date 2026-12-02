import Banner from '../common/Banner';
import Icon from '../common/Icon';
import { formatMinutes, tiffinLabel } from '../../utils/format';
import { useLanguage } from '../../context/LanguageContext';

export default function DeadlineWarnings({ warnings, locationName }) {
  const { language, t } = useLanguage();
  if (!warnings.length) {
    return (
      <Banner tone="success" title={t('No missed deadlines')}>
        {t('Every tiffin in this run is expected to arrive before its deadline.')}
      </Banner>
    );
  }

  return (
    <section className="card card--warning">
      <div className="card__header">
        <h2>
          <Icon name="alert" size={20} /> {t('Deadline warnings')}
        </h2>
        <span className="badge badge--orange">{t('{count} at risk', { count: warnings.length })}</span>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{t('Tiffin')}</th>
              <th>{t('Destination')}</th>
              <th>{t('Expected arrival')}</th>
              <th>{t('Deadline')}</th>
              <th>{t('Delay')}</th>
            </tr>
          </thead>
          <tbody>
            {warnings.map((warning) => {
              const delay = warning.delay_min ?? warning.arrival_min - warning.deadline_min;
              return (
                <tr key={warning.tiffin_id}>
                  <td>
                    <strong>{tiffinLabel(warning.tiffin_id)}</strong>
                  </td>
                  <td>{locationName(warning.dest_id)}</td>
                  <td>{formatMinutes(warning.arrival_min, language)}</td>
                  <td>{formatMinutes(warning.deadline_min, language)}</td>
                  <td className="text-warning">
                    <strong>+{formatMinutes(delay, language)}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
