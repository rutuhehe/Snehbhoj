import test from 'node:test';
import assert from 'node:assert/strict';
import { getHomeRole } from '../src/utils/roleRouting.js';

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
