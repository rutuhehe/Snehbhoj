import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/ors-optimize.js';

function createResponse() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(body) {
      this.body = body;
    },
  };
}

test('ORS proxy forwards valid requests with the raw server-side key', async () => {
  const previousViteKey = process.env.VITE_ORS_API_KEY;
  const previousOrsKey = process.env.ORS_API_KEY;
  const previousFetch = globalThis.fetch;
  let upstreamUrl = '';
  let upstreamOptions;
  process.env.VITE_ORS_API_KEY = ' test-server-key ';
  delete process.env.ORS_API_KEY;
  globalThis.fetch = async (url, options) => {
    upstreamUrl = url;
    upstreamOptions = options;
    return {
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () => '{"routes":[]}',
    };
  };

  try {
    const response = createResponse();
    await handler({
      method: 'POST',
      url: '/api/ors-optimize?operation=optimize',
      body: { vehicles: [{ id: 1 }], shipments: [{ pickup: {}, delivery: {} }] },
    }, response);

    assert.equal(upstreamUrl, 'https://api.openrouteservice.org/optimization');
    assert.equal(upstreamOptions.headers.Authorization, 'test-server-key');
    assert.equal(upstreamOptions.headers['Content-Type'], 'application/json');
    assert.equal(response.statusCode, 200);
    assert.equal(response.body, '{"routes":[]}');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousViteKey === undefined) delete process.env.VITE_ORS_API_KEY;
    else process.env.VITE_ORS_API_KEY = previousViteKey;
    if (previousOrsKey === undefined) delete process.env.ORS_API_KEY;
    else process.env.ORS_API_KEY = previousOrsKey;
  }
});

test('ORS proxy requires shortest preference for directions and rejects unsupported methods', async () => {
  const missingPreferenceResponse = createResponse();
  await handler({
    method: 'POST',
    url: '/api/ors-optimize?operation=directions',
    body: { coordinates: [[72.81, 19.01], [72.82, 19.02]] },
  }, missingPreferenceResponse);
  assert.equal(missingPreferenceResponse.statusCode, 400);

  const methodResponse = createResponse();
  await handler({ method: 'GET', url: '/api/ors-optimize' }, methodResponse);
  assert.equal(methodResponse.statusCode, 405);
  assert.equal(methodResponse.headers.Allow, 'POST');
});

test('ORS proxy forwards shortest directions requests to the GeoJSON endpoint', async () => {
  const previousViteKey = process.env.VITE_ORS_API_KEY;
  const previousOrsKey = process.env.ORS_API_KEY;
  const previousFetch = globalThis.fetch;
  let upstreamUrl = '';
  let upstreamOptions;
  delete process.env.VITE_ORS_API_KEY;
  process.env.ORS_API_KEY = 'directions-server-key';
  globalThis.fetch = async (url, options) => {
    upstreamUrl = url;
    upstreamOptions = options;
    return {
      status: 200,
      headers: { get: () => 'application/geo+json' },
      text: async () => '{"features":[]}',
    };
  };

  try {
    const response = createResponse();
    await handler({
      method: 'POST',
      url: '/api/ors-optimize?operation=directions',
      body: {
        coordinates: [[72.81, 19.01], [72.82, 19.02]],
        preference: 'shortest',
      },
    }, response);

    assert.equal(upstreamUrl, 'https://api.openrouteservice.org/v2/directions/driving-car/geojson');
    assert.equal(upstreamOptions.headers.Authorization, 'directions-server-key');
    assert.equal(JSON.parse(upstreamOptions.body).preference, 'shortest');
    assert.equal(response.statusCode, 200);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousViteKey === undefined) delete process.env.VITE_ORS_API_KEY;
    else process.env.VITE_ORS_API_KEY = previousViteKey;
    if (previousOrsKey === undefined) delete process.env.ORS_API_KEY;
    else process.env.ORS_API_KEY = previousOrsKey;
  }
});
