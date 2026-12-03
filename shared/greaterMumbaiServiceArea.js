import { greaterMumbaiBoundary } from './greaterMumbaiBoundaryData.js';

const polygons = greaterMumbaiBoundary.features.flatMap((feature) => feature.geometry.coordinates);
const rings = polygons.flatMap((polygon) => polygon);
const polygonBounds = polygons.map((polygon) => polygon[0].reduce((bounds, [longitude, latitude]) => ({
  south: Math.min(bounds.south, latitude),
  west: Math.min(bounds.west, longitude),
  north: Math.max(bounds.north, latitude),
  east: Math.max(bounds.east, longitude),
}), { south: 90, west: 180, north: -90, east: -180 }));

export const GREATER_MUMBAI_BOUNDS = rings.reduce((bounds, ring) => ring.reduce((box, [longitude, latitude]) => ({
  south: Math.min(box.south, latitude),
  west: Math.min(box.west, longitude),
  north: Math.max(box.north, latitude),
  east: Math.max(box.east, longitude),
}), bounds), { south: 90, west: 180, north: -90, east: -180 });

export const GREATER_MUMBAI_CENTER = [19.076, 72.8777];
export const OUTSIDE_GREATER_MUMBAI_MESSAGE = 'Please select a location within Greater Mumbai.';

function pointOnSegment(point, start, end) {
  const [x, y] = point;
  const [x1, y1] = start;
  const [x2, y2] = end;
  const cross = (y - y1) * (x2 - x1) - (x - x1) * (y2 - y1);
  if (Math.abs(cross) > 1e-10) return false;
  const dot = (x - x1) * (x2 - x1) + (y - y1) * (y2 - y1);
  return dot >= -1e-10 && dot <= (x2 - x1) ** 2 + (y2 - y1) ** 2 + 1e-10;
}

function ringContains(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[j];
    const b = ring[i];
    if (pointOnSegment(point, a, b)) return true;
    const crosses = ((b[1] > point[1]) !== (a[1] > point[1]))
      && (point[0] < ((a[0] - b[0]) * (point[1] - b[1])) / (a[1] - b[1]) + b[0]);
    if (crosses) inside = !inside;
  }
  return inside;
}

function polygonContains(point, polygon) {
  if (!ringContains(point, polygon[0])) return false;
  return !polygon.slice(1).some((hole) => ringContains(point, hole));
}

export function isWithinGreaterMumbai(latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)
    || lat < GREATER_MUMBAI_BOUNDS.south || lat > GREATER_MUMBAI_BOUNDS.north
    || lon < GREATER_MUMBAI_BOUNDS.west || lon > GREATER_MUMBAI_BOUNDS.east) return false;
  const point = [lon, lat];
  return polygons.some((polygon, index) => {
    const bounds = polygonBounds[index];
    return lat >= bounds.south && lat <= bounds.north && lon >= bounds.west && lon <= bounds.east
      && polygonContains(point, polygon);
  });
}

const toRadians = (degrees) => (degrees * Math.PI) / 180;
function distanceMeters(a, b) {
  const [lon1, lat1] = a;
  const [lon2, lat2] = b;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

/** Checks a straight segment at <= 50m intervals so lines cannot jump across municipal gaps. */
export function segmentStaysWithinGreaterMumbai(start, end, maxStepMeters = 50) {
  if (!Array.isArray(start) || !Array.isArray(end) || start.length < 2 || end.length < 2
    || !start.every((value) => Number.isFinite(Number(value)))
    || !end.every((value) => Number.isFinite(Number(value)))) return false;
  const distance = distanceMeters(start, end);
  const steps = Math.max(1, Math.ceil(distance / maxStepMeters));
  for (let step = 0; step <= steps; step += 1) {
    const ratio = step / steps;
    const longitude = Number(start[0]) + (Number(end[0]) - Number(start[0])) * ratio;
    const latitude = Number(start[1]) + (Number(end[1]) - Number(start[1])) * ratio;
    if (!isWithinGreaterMumbai(latitude, longitude)) return false;
  }
  return true;
}

export function pathStaysWithinGreaterMumbai(coordinates) {
  return Array.isArray(coordinates) && coordinates.length > 0
    && coordinates.every((point) => Array.isArray(point) && point.length >= 2 && isWithinGreaterMumbai(point[1], point[0]))
    && coordinates.slice(1).every((point, index) => segmentStaysWithinGreaterMumbai(coordinates[index], point));
}

export function isGreaterMumbaiLocation(location) {
  return isWithinGreaterMumbai(location?.latitude, location?.longitude);
}

export function resolveGreaterMumbaiMapPick(latitude, longitude) {
  const selectedLatitude = Number(Number(latitude).toFixed(6));
  const selectedLongitude = Number(Number(longitude).toFixed(6));
  return isWithinGreaterMumbai(selectedLatitude, selectedLongitude)
    ? { latitude: selectedLatitude, longitude: selectedLongitude }
    : null;
}
