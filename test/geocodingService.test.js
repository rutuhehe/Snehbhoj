import test from 'node:test';
import assert from 'node:assert/strict';
import { geocodeGreaterMumbaiAddress, ADDRESS_NOT_FOUND_MESSAGE, ADDRESS_OUTSIDE_MUMBAI_MESSAGE } from '../src/services/geocodingService.js';

const respond = (body) => async () => ({ ok: true, json: async () => body });

test('A Greater Mumbai address resolves to its coordinates, scoped to Mumbai', async () => {
  let requested = '';
  const result = await geocodeGreaterMumbaiAddress('Ghatkopar West', {
    fetchImpl: async (url) => { requested = url; return { ok: true, json: async () => [{ lat: '19.0860', lon: '72.9081', display_name: 'Ghatkopar West, Mumbai' }] }; },
  });
  assert.equal(result.latitude, 19.086);
  assert.equal(result.longitude, 72.9081);
  const params = new URL(requested).searchParams;
  assert.equal(params.get('q'), 'Ghatkopar West, Mumbai, Maharashtra, India');
  assert.equal(params.get('bounded'), '1');
});

test('An unknown address is rejected instead of saving empty coordinates', async () => {
  await assert.rejects(geocodeGreaterMumbaiAddress('zzzz', { fetchImpl: respond([]) }), { message: ADDRESS_NOT_FOUND_MESSAGE });
  await assert.rejects(geocodeGreaterMumbaiAddress('x', { fetchImpl: respond([{ lat: '0', lon: '0' }]) }), { message: ADDRESS_NOT_FOUND_MESSAGE });
});

test('An address outside Greater Mumbai is rejected', async () => {
  await assert.rejects(geocodeGreaterMumbaiAddress('Pune station', { fetchImpl: respond([{ lat: '18.5286', lon: '73.8743' }]) }), { message: ADDRESS_OUTSIDE_MUMBAI_MESSAGE });
});
