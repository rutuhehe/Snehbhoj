import { collectorColor, initials } from '../../utils/collectors';

// Collector initials on the collector's own colour. Decorative: the name is always shown beside it.
export default function Avatar({ id, name, size = 36 }) {
  return (
    <span
      className="avatar"
      style={{ background: collectorColor(id), width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
