import { useLanguage } from '../../context/LanguageContext';

// One place that decides the label and colour of every status / type / mode badge.
const BADGES = {
  // tiffin status
  PENDING: { label: 'Pending', tone: 'orange' },
  ASSIGNED: { label: 'Assigned', tone: 'navy' },
  PICKED_UP: { label: 'Picked up', tone: 'teal' },
  IN_TRANSIT: { label: 'In transit', tone: 'navy' },
  DELIVERED: { label: 'Delivered', tone: 'teal' },
  // collector availability
  AVAILABLE: { label: 'Available', tone: 'teal' },
  ON_ROUTE: { label: 'On route', tone: 'navy' },
  ACTIVE: { label: 'Active', tone: 'teal' },
  INACTIVE: { label: 'Inactive', tone: 'grey' },
  // deadlines
  ON_TIME: { label: 'On time', tone: 'teal' },
  LATE: { label: 'Late', tone: 'red' },
  // connections
  BLOCKED: { label: 'Blocked', tone: 'red' },
  OPEN: { label: 'Open', tone: 'teal' },
  // location types
  HOME: { label: 'Home', tone: 'teal' },
  STATION: { label: 'Station', tone: 'navy' },
  OFFICE: { label: 'Office', tone: 'plum' },
  // travel modes
  WALK: { label: 'Walk', tone: 'grey' },
  CYCLE: { label: 'Cycle', tone: 'teal' },
  TRAIN: { label: 'Train', tone: 'navy' },
  // route stop actions
  START: { label: 'Start', tone: 'grey' },
  PICKUP: { label: 'Pickup', tone: 'teal' },
  DROP: { label: 'Drop-off', tone: 'plum' },
  VIA: { label: 'Pass through', tone: 'grey' },
};

export default function StatusBadge({ status, label }) {
  const { t } = useLanguage();
  const badge = BADGES[status] ?? { label: status, tone: 'grey' };
  return <span className={`badge badge--${badge.tone}`}>{t(label ?? badge.label)}</span>;
}

