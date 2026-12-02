# Dabbawala deployment

The repository root is the React + Vite frontend. The Express API is a separate app under `backend/`. Deploy them independently: frontend on Vercel, backend on Render, PostgreSQL/Auth on Supabase.

## Vercel dashboard — frontend

Create a Vercel Project from this Git repository:

| Field | Setting |
| --- | --- |
| Framework Preset | Vite |
| Root Directory | `.` (repository root) |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

The checked-in `vercel.json` rewrites application paths to `/index.html`; no extra dashboard rewrite is needed for React Router.

Add these Project Settings → Environment Variables. Set values for Production. If using Preview deployments, configure the same variables with a backend CORS configuration that explicitly permits the preview origin.

| Name | Value |
| --- | --- |
| `VITE_USE_MOCK` | `false` |
| `VITE_API_BASE_URL` | `https://<render-service-name>.onrender.com/api` |
| `VITE_SUPABASE_URL` | `https://<supabase-project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (legacy anon key also works) |
| `VITE_GOOGLE_MAPS_API_KEY` | Restricted browser key, if Maps is used |
| `VITE_GOOGLE_MAPS_MAP_ID` | Optional map ID |

Replace placeholders with your actual service/project values. Vite values are public in the browser bundle: only the Supabase publishable/anon key belongs in Vercel. Never set a Supabase secret/service-role key as a `VITE_` variable. Redeploy after changing variables.

## Render dashboard — Express API

Create a Render **Web Service** from the backend repository. If this monorepo is connected, use:

| Field | Setting |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/health` |

The server binds to `0.0.0.0` and `process.env.PORT`. Keep it as a Web Service; do not configure the Vercel frontend as a Render Static Site or Web Service.

The root [`render.yaml`](render.yaml) defines that single backend service with the same settings; Render can create it as a Blueprint if preferred.

Set these in the Render service's Environment tab:

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://<supabase-project-ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (legacy anon key also works) |
| `FRONTEND_ORIGINS` | Exact Vercel production origin, e.g. `https://<project>.vercel.app`; comma-separate any custom domain and local dev origin as needed |
| `PORT` | Leave unset; Render supplies this automatically |

The backend uses the publishable key and each caller's verified bearer token. No service-role key is used or required. Do not place private credentials in frontend settings or the repository.

Local backend setup: copy `backend/.env.example` to `backend/.env`, fill the Supabase URL and publishable key, and run `npm install` then `npm run dev` from `backend/`. Local Vite keeps `VITE_API_BASE_URL=http://localhost:5000/api` in the root `.env.example`.

## Supabase dashboard

1. Apply the migrations from `supabase/migrations` to the intended Supabase project as described in [SUPABASE_SETUP.md](SUPABASE_SETUP.md).
2. In Authentication → URL Configuration, set Site URL to the Vercel production origin. Add allowed redirect URLs for the Vercel origin and `/reset-password`; add `http://localhost:5173/**` for local development.
3. Provision the first admin through a trusted process. Public registration can only create CUSTOMER profiles.
4. Keep RLS enabled. The frontend uses the publishable key with the signed-in user's session; Express uses request-scoped clients with the caller's access token.

## Deployment checks

After Vercel and Render have deployed, check `https://<render-service-name>.onrender.com/health`, then sign in on Vercel. Verify customer registration, collector application submission, admin approval, RLS-protected CRUD, admin assignment/order sequence, route optimization, and run history. Use the verification checklist in the task report and test an expired/invalid token plus an unreachable blocked route.

Production API requests read `VITE_API_BASE_URL`. The localhost API fallback is development-only; a production build with the variable missing fails with a configuration error.
