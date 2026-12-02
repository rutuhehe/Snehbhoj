import NetworkMap from './NetworkMap';
import MapLegend from './MapLegend';
import { collectorColor } from '../../utils/collectors';

// Shows one collector's route on top of the network diagram.
export default function RouteMap({ locations, edges, route }) {
  return (
    // --route-color is picked up by the route line, arrows, stop badges and legend.
    <div className="route-map" style={route ? { '--route-color': collectorColor(route.collector_id) } : undefined}>
      <NetworkMap locations={locations} edges={edges} route={route} labelMode="route" />
      <MapLegend showRoute />
    </div>
  );
}
