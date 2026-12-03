import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveGreaterMumbaiMapPick } from '../shared/greaterMumbaiServiceArea.js';

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const locationForm = source('../src/components/locations/LocationForm.jsx');
const leafletMap = source('../src/components/map/LeafletMap.jsx');
const mapSetup = source('../src/pages/MapSetup.jsx');

test('Add Location reuses the shared Leaflet map and passes coordinate selection callbacks', () => {
  assert.match(locationForm, /import LeafletMap from ['"]\.\.\/map\/LeafletMapLoader['"]/);
  assert.match(locationForm, /selectedCoordinates=/);
  assert.match(locationForm, /onMapPick=\{handleMapPick\}/);
  assert.match(locationForm, /onMapPickRejected=\{setMapPickError\}/);
  assert.match(locationForm, /setFieldValue\('latitude'/);
  assert.match(locationForm, /setFieldValue\('longitude'/);
});

test('map selection rounds valid Greater Mumbai coordinates and rejects surrounding municipalities', () => {
  assert.deepEqual(resolveGreaterMumbaiMapPick(18.94_000_04, 72.82_000_04), {
    latitude: 18.94,
    longitude: 72.82,
  });
  assert.equal(resolveGreaterMumbaiMapPick(19.2183, 72.9781), null, 'Thane is rejected');
  assert.equal(resolveGreaterMumbaiMapPick(19.033, 73.029), null, 'Navi Mumbai is rejected');
});

test('rejected map picks do not call the coordinate update callback or replace the selected marker', () => {
  assert.match(leafletMap, /if \(!selection\)\s*\{\s*onMapPickRejected\?\.\(OUTSIDE_GREATER_MUMBAI_MESSAGE\);\s*return;\s*\}\s*onMapPick\?\.\(selection\)/);
  assert.match(leafletMap, /selectedCoordinates\s*&&\s*isGreaterMumbaiLocation\(selectedCoordinates\)/);
  assert.match(leafletMap, /locationIcon\('location-selected is-active', '\+'/);
});

test('Add Location map uses OpenStreetMap tiles with attribution and has no Google Maps dependency', () => {
  assert.match(leafletMap, /https:\/\/tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
  assert.match(leafletMap, /openstreetmap\.org\/copyright/);
  for (const file of [
    '../src/components/locations/LocationForm.jsx',
    '../src/components/map/LeafletMap.jsx',
    '../src/pages/MapSetup.jsx',
    '../README.md',
    '../DEPLOYMENT.md',
  ]) {
    assert.doesNotMatch(source(file), /Google Maps|GoogleNetworkMap|VITE_GOOGLE_MAPS_API_KEY/i, `${file} must not require Google Maps`);
  }
  assert.match(mapSetup, /import LeafletMap from ['"]\.\.\/components\/map\/LeafletMapLoader['"]/);
});
