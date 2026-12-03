import express from 'express';
import cors from 'cors';
import { authenticateRequest, requireAdmin } from './supabase.js';
import { errorHandler, HttpError } from './errors.js';
import { calculateAndPersistRun } from './optimize.js';

export function allowedOrigins(env = process.env) {
  return (env.FRONTEND_ORIGINS || env.FRONTEND_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function createApp({ env = process.env } = {}) {
  const app = express();
  const origins = allowedOrigins(env);
  app.disable('x-powered-by');
  app.use(cors({ origin(origin, callback) {
    if (!origin || origins.includes(origin)) return callback(null, true);
    return callback(new HttpError(403, 'This origin is not allowed by CORS.'));
  }, credentials: false }));
  app.use(express.json({ limit: '256kb' }));

  app.get('/health', (_request, response) => response.status(200).json({ status: 'ok' }));
  app.get('/api/health', (_request, response) => response.status(200).json({ status: 'ok' }));

  app.post('/api/optimize', authenticateRequest, requireAdmin, async (request, response, next) => {
    try {
      const result = await calculateAndPersistRun({
        supabase: request.auth.supabase,
        assignments: request.body?.assignments,
      });
      response.status(201).json(result);
    } catch (error) {
      next(error);
    }
  });

  app.use((_request, _response, next) => next(new HttpError(404, 'API route was not found.')));
  app.use((error, request, response, next) => {
    if (error instanceof SyntaxError && 'body' in error) return response.status(400).json({ error: { message: 'Request body must be valid JSON.' } });
    return next(error);
  });
  app.use(errorHandler);
  return app;
}
