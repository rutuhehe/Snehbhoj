import Icon from './Icon';

// tone: navy | teal | orange | plain
export default function StatCard({ label, value, sub, icon, tone = 'navy' }) {
  return (
    <div className={`stat-card stat-card--${tone}`}>
      {icon && (
        <div className="stat-card__icon">
          <Icon name={icon} size={20} />
        </div>
      )}
      <div className="stat-card__body">
        <span className="stat-card__label">{label}</span>
        <strong className="stat-card__value">{value}</strong>
        {sub && <span className="stat-card__sub">{sub}</span>}
      </div>
    </div>
  );
}
