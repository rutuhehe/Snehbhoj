import test from 'node:test';
import assert from 'node:assert/strict';
import { getHomeRole } from '../src/utils/roleRouting.js';
import { getRoleOrderMenuItems } from '../src/utils/navigation.js';

test('ADMIN profiles receive the admin home', () => {
  assert.equal(getHomeRole(['ADMIN']), 'ADMIN');
});

test('CUSTOMER profiles receive the customer home', () => {
  assert.equal(getHomeRole(['CUSTOMER']), 'CUSTOMER');
});

test('COLLECTOR profiles receive the collector interface', () => {
  assert.equal(getHomeRole(['COLLECTOR']), 'COLLECTOR');
});

test('profiles with no supported role receive no protected home', () => {
  assert.equal(getHomeRole([]), null);
  assert.equal(getHomeRole(['UNKNOWN']), null);
});

test('customers can navigate to the shared network but not administration pages', () => {
  assert.deepEqual(getRoleOrderMenuItems(['CUSTOMER']).map((item) => item.to), ['/tiffin-orders', '/maps']);
});

test('collectors can navigate to their route history but not route optimization', () => {
  assert.deepEqual(getRoleOrderMenuItems(['COLLECTOR']).map((item) => item.to), ['/tiffin-orders', '/maps', '/run-history']);
});
