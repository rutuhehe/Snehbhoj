const ORS_ENDPOINTS = {
  optimize: 'https://api.openrouteservice.org/optimization',
  directions: 'https://api.openrouteservice.org/v2/directions/driving-car/geojson',
};

function sendJson(response, status, payload) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.end(JSON.stringify(payload));
}

function parseJson(raw) {
  if (!raw) throw new Error('A JSON request body is required.');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The request body must be a JSON object.');
  }
  return parsed;
}

async function readJsonBody(request) {
  if (request.body && typeof request.body === 'object' && !Buffer.isBuffer(request.body)) {
    return request.body;
  }
  if (typeof request.body === 'string' || Buffer.isBuffer(request.body)) {
    return parseJson(request.body.toString());
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new Error('The request body is too large.');
    chunks.push(chunk);
  }
  return parseJson(Buffer.concat(chunks).toString());
}

function getOperation(request) {
  const url = new URL(request.url || '/', 'http://localhost');
  return url.searchParams.get('operation') || request.query?.operation;
}

function isValidBody(operation, body) {
  if (operation === 'optimize') {
    return Array.isArray(body.vehicles) && body.vehicles.length > 0
      && Array.isArray(body.shipments) && body.shipments.length > 0;
  }
  return Array.isArray(body.coordinates) && body.coordinates.length >= 2;
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return sendJson(response, 405, { error: 'Method not allowed.' });
  }

  const operation = getOperation(request);
  const endpoint = ORS_ENDPOINTS[operation];
  if (!endpoint) return sendJson(response, 400, { error: 'Unsupported ORS operation.' });

  let body;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    return sendJson(response, 400, { error: error.message || 'Invalid JSON request body.' });
  }
  if (!isValidBody(operation, body)) {
    return sendJson(response, 400, { error: 'The ORS request body is incomplete.' });
  }
  if (operation === 'directions' && body.preference !== 'shortest') {
    return sendJson(response, 400, { error: 'Directions requests must use the shortest preference.' });
  }

  const apiKey = process.env.VITE_ORS_API_KEY?.trim() || process.env.ORS_API_KEY?.trim() || '';
  if (!apiKey) return sendJson(response, 503, { error: 'OpenRouteService is not configured on the server.' });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
        Accept: operation === 'directions' ? 'application/geo+json' : 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    response.statusCode = upstream.status;
    response.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    response.end(await upstream.text());
  } catch (error) {
    sendJson(response, error.name === 'AbortError' ? 504 : 502, {
      error: error.name === 'AbortError'
        ? 'OpenRouteService request timed out.'
        : 'OpenRouteService request failed.',
    });
  } finally {
    clearTimeout(timeout);
  }
}
