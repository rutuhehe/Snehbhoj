import { latLngBounds } from 'leaflet';
import { GREATER_MUMBAI_BOUNDS, GREATER_MUMBAI_CENTER } from '../../shared/greaterMumbaiServiceArea.js';

export const GREATER_MUMBAI_CENTER_LEAFLET = GREATER_MUMBAI_CENTER;
export const GREATER_MUMBAI_MAP_BOUNDS = latLngBounds(
  [GREATER_MUMBAI_BOUNDS.south, GREATER_MUMBAI_BOUNDS.west],
  [GREATER_MUMBAI_BOUNDS.north, GREATER_MUMBAI_BOUNDS.east],
);
export const GREATER_MUMBAI_MIN_ZOOM = 10;
export const GREATER_MUMBAI_MAX_ZOOM = 19;
