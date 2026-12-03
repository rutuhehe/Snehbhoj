import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';

test('GET /health returns healthy status without Supabase credentials', async (t) => {
  const server = createServer(createApp({ env: { FRONTEND_ORIGINS: 'http://localhost:5173' } }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('POST /api/optimize rejects requests without a Supabase bearer token', async (t) => {
  const server = createServer(createApp({ env: { FRONTEND_ORIGINS: 'http://localhost:5173' } }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/optimize`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assignments: [] }),
  });
  assert.equal(response.status, 401);
  assert.match((await response.json()).error.message, /access token/i);
});

test('CORS accepts the Vercel origin when the configured origin has a trailing slash', async (t) => {
  const server = createServer(createApp({ env: { FRONTEND_ORIGINS: 'https://snehbhoj.vercel.app/' } }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/health`, {
    headers: { Origin: 'https://snehbhoj.vercel.app' },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://snehbhoj.vercel.app');
});
