import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiBaseUrl } from '../src/services/api.js';

test('API base URL adds the backend /api prefix when given only the Render origin', () => {
  assert.equal(normalizeApiBaseUrl('https://backend.onrender.com'), 'https://backend.onrender.com/api');
});

test('API base URL preserves an existing /api prefix and removes trailing slashes', () => {
  assert.equal(normalizeApiBaseUrl('https://backend.onrender.com/api/'), 'https://backend.onrender.com/api');
});

test('API base URL leaves missing configuration empty for the existing production error', () => {
  assert.equal(normalizeApiBaseUrl(' '), '');
});
