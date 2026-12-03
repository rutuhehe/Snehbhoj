# Supabase project setup

The repository includes the initial schema and follow-up migrations in `supabase/migrations/`, configured for the Supabase CLI in `supabase/config.toml`. In addition to the initial schema, `20261204120000_network_submissions_and_delivery_progress.sql` adds the location address field, customer/collector network submissions, admin review, collector delivery status history and assignment-capacity enforcement. React Auth/CRUD and the Express optimizer use the official `@supabase/supabase-js` client with a publishable key. RLS is the access boundary; no service-role key is used by the application.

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
- `VITE_GOOGLE_MAPS_API_KEY` (browser key restricted by HTTP referrer and Maps JavaScript/Places/Routes API)
- `VITE_GOOGLE_MAPS_MAP_ID` (optional custom map ID; use a configured ID for production Advanced Markers)

Backend (copy `backend/.env.example` to `backend/.env`, or use Render Environment Variables):

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `FRONTEND_ORIGINS`
- `PORT` (Render supplies it automatically)

Do not expose a Supabase secret/service-role key in browser settings. The browser's publishable key is intended to be public and RLS must remain enabled.
The Google Maps browser key is also visible to clients by design; restrict it in Google Cloud to the production/local
HTTP referrers and only the APIs used by the app. It is not a backend secret.

## Network approval and delivery status

Customers can submit home/office address proposals and collectors can report missing locations, incorrect addresses or
inaccessible connections. All submissions are owner-scoped by RLS; only an administrator can review one. Approving a
new-location proposal inserts the verified location, while approving an inaccessible-connection report blocks the saved
connection. Collectors cannot directly edit the master location or connection tables.

Collector order updates are enforced by a database trigger in this order: `ASSIGNED → PICKED_UP → IN_TRANSIT →
DELIVERED`. Status changes are recorded in `tiffin_order_status_events`. Database triggers also prevent assigning new
orders to inactive collectors or exceeding capacity. Dijkstra route planning remains a separate admin action; it does
not perform global collector allocation or automatically choose stop order.

## First admin provisioning

Register a real account and verify it through Supabase Auth. A trusted project administrator must then provision that profile as `ADMIN` through a secure administrative SQL/editor process. Public registration always creates `CUSTOMER`; do not promote a role using editable user metadata. Collector applicants remain customers until the admin approval RPC links/creates their collector record.
