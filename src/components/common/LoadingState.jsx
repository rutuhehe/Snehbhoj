// Loading placeholders (skeletons) shaped roughly like the content that is on its way.
//   variant: 'page' (stat cards + panel) | 'results' | 'table'
const LAYOUTS = {
  page: { stats: 4, panels: ['tall'] },
  results: { stats: 6, panels: ['short', 'tall'] },
  table: { stats: 0, panels: ['table'] },
};

export default function LoadingState({ message = 'Loading…', variant = 'page' }) {
  const { stats, panels } = LAYOUTS[variant] ?? LAYOUTS.page;

  return (
    <div className="loading-state" role="status">
      <p className="loading-state__message">
        <span className="spinner" aria-hidden="true" />
        {message}
      </p>
      <div className="loading-state__shapes" aria-hidden="true">
        {stats > 0 && (
          <div className={`grid grid--${stats}`}>
            {Array.from({ length: stats }, (_, i) => (
              <div key={i} className="skeleton skeleton--stat" />
            ))}
          </div>
        )}
        {panels.map((panel) =>
          panel === 'table' ? (
            <div key={panel} className="skeleton-rows">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="skeleton skeleton--row" />
              ))}
            </div>
          ) : (
            <div key={panel} className={`skeleton skeleton--${panel}`} />
          ),
        )}
      </div>
    </div>
  );
}
