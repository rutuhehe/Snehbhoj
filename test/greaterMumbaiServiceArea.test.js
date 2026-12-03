import test from 'node:test';
import assert from 'node:assert/strict';
import { GREATER_MUMBAI_BOUNDS, isWithinGreaterMumbai, pathStaysWithinGreaterMumbai, segmentStaysWithinGreaterMumbai } from '../shared/greaterMumbaiServiceArea.js';

test('municipal ward geometry includes representative Greater Mumbai areas', () => {
  assert.equal(isWithinGreaterMumbai(18.94, 72.82), true, 'South Mumbai');
  assert.equal(isWithinGreaterMumbai(19.076, 72.8777), true, 'central Mumbai');
  assert.equal(isWithinGreaterMumbai(19.17, 72.96), true, 'Mulund side of the eastern suburbs');
  assert.equal(isWithinGreaterMumbai(19.24, 72.86), true, 'Dahisar side of the western suburbs');
});

test('municipal ward geometry excludes representative surrounding municipalities', () => {
  assert.equal(isWithinGreaterMumbai(19.2183, 72.9781), false, 'Thane');
  assert.equal(isWithinGreaterMumbai(19.033, 73.029), false, 'Navi Mumbai');
  assert.equal(isWithinGreaterMumbai(19.29, 72.87), false, 'Mira-Bhayandar side');
  assert.equal(isWithinGreaterMumbai(19.24, 73.13), false, 'Kalyan-Dombivli side');
  assert.equal(isWithinGreaterMumbai(18.99, 73.11), false, 'Panvel side');
});

test('municipal bounds come from the ward geometry bounding box', () => {
  assert.ok(GREATER_MUMBAI_BOUNDS.south < 18.95);
  assert.ok(GREATER_MUMBAI_BOUNDS.north > 19.25);
  assert.ok(GREATER_MUMBAI_BOUNDS.west < 72.79);
  assert.ok(GREATER_MUMBAI_BOUNDS.east > 72.97);
});

test('segments and paths cannot cross municipal gaps', () => {
  assert.equal(segmentStaysWithinGreaterMumbai([72.82, 18.94], [72.83, 18.95]), true);
  assert.equal(pathStaysWithinGreaterMumbai([[72.82, 18.94], [72.83, 18.95]]), true);
  assert.equal(segmentStaysWithinGreaterMumbai([72.9, 19.1], [73.02, 19.1]), false);
  assert.equal(pathStaysWithinGreaterMumbai([[72.82, 18.94], [73.03, 19.03]]), false);
});
