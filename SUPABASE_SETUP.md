# Supabase project setup

The repository includes the approved initial schema in `supabase/migrations/20261202120000_initial_schema.sql`, configured for the Supabase CLI in `supabase/config.toml`. React Auth/CRUD and the Express optimizer use the official `@supabase/supabase-js` client with a publishable key. RLS is the access boundary; no service-role key is used by the application.

## Apply the database migration

Install the [Supabase CLI](https://supabase.com/docs/guides/cli), select the intended Supabase project, and from the repository root run:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Review the linked project before running `db push`. For a local Supabase stack, use `supabase start` and apply migrations with `supabase db reset` only when intentionally resetting that local database.

## Configure application environments

Frontend (local `.env`, Vercel Environment Variables):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_USE_MOCK` (`true` uses local mock domain data; `false` uses Supabase CRUD)
- `VITE_API_BASE_URL` (Express optimizer; localhost default only in Vite development)

Backend (copy `backend/.env.example` to `backend/.env`, or use Render Environment Variables):

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `FRONTEND_ORIGINS`
- `PORT` (Render supplies it automatically)

Do not expose a Supabase secret/service-role key in browser settings. The browser's publishable key is intended to be public and RLS must remain enabled.

## First admin provisioning

Register a real account and verify it through Supabase Auth. A trusted project administrator must then provision that profile as `ADMIN` through a secure administrative SQL/editor process. Public registration always creates `CUSTOMER`; do not promote a role using editable user metadata. Collector applicants remain customers until the admin approval RPC links/creates their collector record.
