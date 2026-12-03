import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCollector, validateLocation } from '../src/utils/validators.js';

const location = {
  name: 'Andheri Home',
  type: 'HOME',
  x: '100',
  y: '100',
  latitude: '19.1197',
  longitude: '72.8468',
};

test('location validation accepts optional paired geographic coordinates', () => {
  assert.deepEqual(validateLocation(location, []), {});
  assert.deepEqual(validateLocation({ ...location, latitude: '', longitude: '' }, []), {});
});

test('location validation rejects partial and out-of-range geographic coordinates', () => {
  const partial = validateLocation({ ...location, longitude: '' }, []);
  assert.equal(partial.longitude, 'Enter both latitude and longitude, or leave both empty.');

  const outOfRange = validateLocation({ ...location, latitude: '91' }, []);
  assert.equal(outOfRange.latitude, 'Latitude must be between -90 and 90.');
});

test('collector validation requires an explicit active account status', () => {
  const locations = new Map([[1, { id: 1 }]]);
  const valid = { name: 'Ramesh', capacity: '5', start_location_id: '1', status: 'ACTIVE' };
  assert.deepEqual(validateCollector(valid, locations), {});
  assert.equal(validateCollector({ ...valid, status: 'PAUSED' }, locations).status, 'Choose ACTIVE or INACTIVE.');
});
