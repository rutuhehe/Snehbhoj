import { useMemo } from 'react';
import { MAP_SIZE } from '../../utils/constants';
import EmptyState from '../common/EmptyState';

// Illustrative SVG network diagram. Pure drawing: no algorithms.
//
// props
//   locations, edges   data from the app
//   selectedId, onSelect(id | null)   optional node selection
//   route              optional { stops: [...], path_location_ids?: [...] } to highlight
//   labelMode          'all' | 'route' | 'none'  (which travel-time labels to draw)

const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

function NodeShape({ type }) {
  if (type === 'STATION') return <rect x="-10" y="-10" width="20" height="20" rx="4" />;
  if (type === 'OFFICE') return <polygon points="0,-13 13,0 0,13 -13,0" />;
  return <circle r="10" />;
}

// Moves a segment sideways so "A to B" and "B to A" do not overlap, and stops it at the node edge.
function offsetSegment(a, b, offset, trim) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const nx = uy * offset;
  const ny = -ux * offset;
  const t = length > trim * 2 + 6 ? trim : 0;
  return { x1: a.x + nx + ux * t, y1: a.y + ny + uy * t, x2: b.x + nx - ux * t, y2: b.y + ny - uy * t };
}

function buildRouteInfo(route, byId) {
  if (!route) return null;
  const stops = [...(route.stops ?? [])].sort((a, b) => a.stop_order - b.stop_order);
  const rawPath = route.path_location_ids?.length ? route.path_location_ids : stops.map((s) => s.location_id);
  const path = rawPath.filter((id) => byId.has(id));

  const segments = [];
  const edgeKeys = new Set();
  for (let i = 0; i < path.length - 1; i += 1) {
    if (path[i] !== path[i + 1]) {
      segments.push({ from: byId.get(path[i]), to: byId.get(path[i + 1]) });
      edgeKeys.add(edgeKey(path[i], path[i + 1]));
    }
  }

  // Numbered badges: S for the first stop, then 1, 2, 3... for pickups and drop-offs.
  const badges = new Map();
  let counter = 0;
  stops.forEach((stop, index) => {
    if (!byId.has(stop.location_id)) return;
    let label = null;
    if (index === 0) label = 'S';
    else if (stop.action !== 'VIA') label = String((counter += 1));
    if (label) badges.set(stop.location_id, [...(badges.get(stop.location_id) ?? []), label]);
  });

  return { segments, edgeKeys, nodeIds: new Set(path), badges };
}

export default function NetworkMap({ locations, edges, selectedId = null, onSelect, route = null, labelMode = 'all' }) {
  const byId = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const routeInfo = useMemo(() => buildRouteInfo(route, byId), [route, byId]);

  if (!locations.length) {
    return (
      <EmptyState
        icon="map"
        title="No network to draw yet"
        message="Add locations and connections in Map Setup."
      />
    );
  }

  const select = (event, id) => {
    event.stopPropagation();
    onSelect?.(id);
  };

  return (
    <svg
      className="network-map"
      viewBox={`-40 0 ${MAP_SIZE.width + 80} ${MAP_SIZE.height}`}
      role="img"
      aria-label="Illustrative network diagram of homes, stations and offices"
      onClick={() => onSelect?.(null)}
    >
      <defs>
        <marker id="route-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="map-route__arrow" />
        </marker>
      </defs>

      {/* connections */}
      {edges.map((edge) => {
        const a = byId.get(edge.from_id);
        const b = byId.get(edge.to_id);
        if (!a || !b) return null;
        const onRoute = routeInfo?.edgeKeys.has(edgeKey(edge.from_id, edge.to_id));
        const dimmed = routeInfo && !onRoute;
        const showLabel = labelMode === 'all' || (labelMode === 'route' && onRoute);
        const text = `${edge.time_min}m`;
        const width = text.length * 7 + 14;
        return (
          <g
            key={edge.id}
            className={`map-edge map-edge--${edge.mode.toLowerCase()} ${edge.blocked ? 'map-edge--blocked' : ''} ${dimmed ? 'map-edge--dim' : ''}`}
          >
            <title>{`${a.name} – ${b.name}: ${edge.time_min} min by ${edge.mode.toLowerCase()}${edge.blocked ? ' (blocked)' : ''}`}</title>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
            {showLabel && (
              <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`} className="map-edge__label">
                <rect x={-width / 2} y="-8" width={width} height="16" rx="8" />
                <text textAnchor="middle" dominantBaseline="central">
                  {text}
                </text>
              </g>
            )}
            {edge.blocked && (
              <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 16})`} className="map-edge__block">
                <circle r="7" />
                <path d="M-3 -3 L3 3 M3 -3 L-3 3" />
              </g>
            )}
          </g>
        );
      })}

      {/* highlighted route */}
      {routeInfo?.segments.map((segment, index) => {
        const line = offsetSegment(segment.from, segment.to, 3.5, 14);
        return <line key={index} className="map-route" markerEnd="url(#route-arrow)" {...line} />;
      })}

      {/* nodes */}
      {locations.map((loc) => {
        const selected = loc.id === selectedId;
        const dimmed = routeInfo && !routeInfo.nodeIds.has(loc.id);
        const labels = routeInfo?.badges.get(loc.id);
        const badgeText = labels?.join(',');
        const badgeWidth = badgeText ? badgeText.length * 7 + 12 : 0;
        const interactive = Boolean(onSelect);
        return (
          <g
            key={loc.id}
            transform={`translate(${loc.x} ${loc.y})`}
            className={`map-node map-node--${loc.type.toLowerCase()} ${selected ? 'is-selected' : ''} ${dimmed ? 'map-node--dim' : ''} ${interactive ? 'is-interactive' : ''}`}
            onClick={interactive ? (event) => select(event, loc.id) : undefined}
            onKeyDown={
              interactive
                ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      select(event, loc.id);
                    }
                  }
                : undefined
            }
            tabIndex={interactive ? 0 : undefined}
            role={interactive ? 'button' : undefined}
            aria-label={`${loc.name}, ${loc.type.toLowerCase()}`}
          >
            <title>{loc.name}</title>
            {selected && <circle className="map-node__ring" r="20" />}
            <NodeShape type={loc.type} />
            <text className="map-node__glyph" textAnchor="middle" dominantBaseline="central">
              {loc.type[0]}
            </text>
            <text className="map-node__label" y="28" textAnchor="middle">
              {loc.name}
            </text>
            {badgeText && (
              <g className="map-badge" transform="translate(10 -22)">
                <rect x="0" y="-9" width={badgeWidth} height="18" rx="9" />
                <text x={badgeWidth / 2} textAnchor="middle" dominantBaseline="central">
                  {badgeText}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
