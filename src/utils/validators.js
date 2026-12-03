import { LOCATION_TYPES, TRAVEL_MODES, MAP_SIZE, MAP_PADDING } from './constants.js';
import { isGreaterMumbaiLocation, OUTSIDE_GREATER_MUMBAI_MESSAGE } from '../../shared/greaterMumbaiServiceArea.js';

// Each validator returns an object of { fieldName: 'message' }. Empty object = valid.
// Form values arrive as strings straight from the inputs.

const text = (value) => String(value ?? '').trim();
const isPositiveInt = (value) => /^\d+$/.test(text(value)) && Number(value) > 0;
const isNumber = (value) => text(value) !== '' && Number.isFinite(Number(value));

export function validateLocation(values, locations, editingId = null) {
  const errors = {};
  const name = text(values.name);

  if (!name) errors.name = 'Location name is required.';
  else if (locations.some((l) => l.id !== editingId && l.name.toLowerCase() === name.toLowerCase())) {
    errors.name = 'A location with this name already exists.';
  }

  if (!LOCATION_TYPES.includes(values.type)) errors.type = 'Choose HOME, STATION or OFFICE.';

  const maxX = MAP_SIZE.width - MAP_PADDING;
  const maxY = MAP_SIZE.height - MAP_PADDING;
  if (!isNumber(values.x) || Number(values.x) < MAP_PADDING || Number(values.x) > maxX) {
    errors.x = `X must be a number between ${MAP_PADDING} and ${maxX}.`;
  }
  if (!isNumber(values.y) || Number(values.y) < MAP_PADDING || Number(values.y) > maxY) {
    errors.y = `Y must be a number between ${MAP_PADDING} and ${maxY}.`;
  }

  const latitude = text(values.latitude);
  const longitude = text(values.longitude);
  if (!latitude && !longitude) {
    errors.latitude = 'Choose a map location inside Greater Mumbai.';
    errors.longitude = 'Choose a map location inside Greater Mumbai.';
  } else if (Boolean(latitude) !== Boolean(longitude)) {
    if (!latitude) errors.latitude = 'Enter both latitude and longitude, or leave both empty.';
    if (!longitude) errors.longitude = 'Enter both latitude and longitude, or leave both empty.';
  } else if (latitude && longitude) {
    if (!isNumber(latitude) || Number(latitude) < -90 || Number(latitude) > 90) {
      errors.latitude = 'Latitude must be between -90 and 90.';
    }
    if (!isNumber(longitude) || Number(longitude) < -180 || Number(longitude) > 180) {
      errors.longitude = 'Longitude must be between -180 and 180.';
    }
    if (!errors.latitude && !errors.longitude && !isGreaterMumbaiLocation({ latitude: Number(latitude), longitude: Number(longitude) })) {
      errors.latitude = OUTSIDE_GREATER_MUMBAI_MESSAGE;
      errors.longitude = OUTSIDE_GREATER_MUMBAI_MESSAGE;
    }
  }
  return errors;
}

export function validateConnection(values, locations, edges, editingId = null) {
  const errors = {};
  const ids = new Set(locations.map((l) => l.id));
  const from = Number(values.from_id);
  const to = Number(values.to_id);

  if (!values.from_id || !ids.has(from)) errors.from_id = 'Choose the starting location.';
  if (!values.to_id || !ids.has(to)) errors.to_id = 'Choose the end location.';

  if (!errors.from_id && !errors.to_id) {
    if (from === to) {
      errors.to_id = 'A connection must join two different locations.';
    } else if (
      edges.some(
        (e) =>
          e.id !== editingId &&
          ((e.from_id === from && e.to_id === to) || (e.from_id === to && e.to_id === from)),
      )
    ) {
      errors.to_id = 'These two locations are already connected.';
    }
  }

  if (!isPositiveInt(values.time_min)) {
    errors.time_min = 'Travel time must be a positive whole number of minutes.';
  }
  if (!TRAVEL_MODES.includes(values.mode)) errors.mode = 'Choose WALK, CYCLE or TRAIN.';
  return errors;
}

export function validateTiffin(values, locationById) {
  const errors = {};
  const pickup = locationById.get(Number(values.pickup_id));
  const dest = locationById.get(Number(values.dest_id));

  if (!values.pickup_id) errors.pickup_id = 'Choose a pickup home.';
  else if (!pickup || pickup.type !== 'HOME') errors.pickup_id = 'Pickup location must be a HOME.';
  else if (!isGreaterMumbaiLocation(pickup)) errors.pickup_id = OUTSIDE_GREATER_MUMBAI_MESSAGE;

  if (!values.dest_id) errors.dest_id = 'Choose a destination office.';
  else if (!dest || dest.type !== 'OFFICE') errors.dest_id = 'Destination must be an OFFICE.';
  else if (!isGreaterMumbaiLocation(dest)) errors.dest_id = OUTSIDE_GREATER_MUMBAI_MESSAGE;

  if (!isPositiveInt(values.deadline_min)) {
    errors.deadline_min = 'Deadline must be a positive whole number of minutes.';
  }
  return errors;
}

export function validateCollector(values, locationById) {
  const errors = {};
  if (!text(values.name)) errors.name = 'Collector name is required.';
  if (!isPositiveInt(values.capacity)) errors.capacity = 'Capacity must be a positive whole number.';
  if (!['ACTIVE', 'INACTIVE'].includes(values.status)) errors.status = 'Choose ACTIVE or INACTIVE.';
  if (!values.start_location_id || !locationById.has(Number(values.start_location_id))) {
    errors.start_location_id = 'Choose a valid starting location.';
  } else if (!isGreaterMumbaiLocation(locationById.get(Number(values.start_location_id)))) {
    errors.start_location_id = OUTSIDE_GREATER_MUMBAI_MESSAGE;
  }
  return errors;
}

export const hasErrors = (errors) => Object.values(errors).some(Boolean);
