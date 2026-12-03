// Central API configuration. Every service imports from here.
//
//   VITE_USE_MOCK=true|false         -> mock services (default) or the real Express API
//   VITE_API_BASE_URL=https://...    -> where the Express API lives
//
// Used only for the Express route optimizer; normal CRUD and Auth use Supabase directly.

const environment = import.meta.env ?? {};
const localApiFallback = environment.DEV ? 'http://localhost:5000/api' : '';
export function normalizeApiBaseUrl(value) {
  const baseUrl = String(value ?? '').trim().replace(/\/+$/, '');
  if (!baseUrl || /\/api$/i.test(baseUrl)) return baseUrl;
  return `${baseUrl}/api`;
}

export const API_BASE_URL = normalizeApiBaseUrl(environment.VITE_API_BASE_URL || localApiFallback);

// The mock switch only applies in local development; production builds always use real services.
export const USE_MOCK = Boolean(environment.DEV) && String(environment.VITE_USE_MOCK ?? 'true').toLowerCase() !== 'false';

export class ApiError extends Error {
  constructor(message, status = 0, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

// Expected error body from the backend:  { "error": { "message": "...", "details": [...] } }
// Also tolerated: { "message": "..." } and { "error": "..." }.
function readErrorMessage(data, status) {
  if (data) {
    if (typeof data.error === 'string') return data.error;
    if (data.error && data.error.message) return data.error.message;
    if (data.message) return data.message;
  }
  return `Request failed (HTTP ${status}).`;
}

export async function request(path, { method = 'GET', body, headers = {} } = {}) {
  if (!API_BASE_URL) {
    throw new ApiError('VITE_API_BASE_URL is not configured for this deployment.');
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Cannot reach the स्नेहbhoj server at ${API_BASE_URL}. Check that the backend is running, or set VITE_USE_MOCK=true.`,
    );
  }

  let data = null;
  const raw = await response.text();
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(readErrorMessage(data, response.status), response.status, data?.error?.details ?? null);
  }
  return data;
}
