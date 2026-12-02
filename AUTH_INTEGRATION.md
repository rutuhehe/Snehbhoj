# Authentication integration

The frontend uses Supabase Auth through `src/services/supabaseClient.js` and `authService.js`.

- Customer and collector-applicant registration both create Supabase Auth accounts. Collector intent is stored only as a signup request; the database trigger always creates a `CUSTOMER` profile.
- When an applicant is authenticated, the frontend submits a pending application. If email confirmation is enabled, it submits the application after the applicant confirms and signs in.
- Login, session restoration, logout, password reset email, and password update use the Supabase Auth SDK.
- AuthContext obtains the trusted role from `public.profiles`; it never trusts editable metadata for permissions.
- Express verifies each bearer token with Supabase Auth and independently reads the trusted profile role. Admin optimization is rejected for other roles.
- Admin approval uses the restricted `admin_review_collector_application` RPC. Admin accounts must be provisioned through a trusted process.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the frontend. Configure Supabase Auth Site URL and allowed redirects for the Vercel origin and `/reset-password` (plus localhost during local development). See [SUPABASE_SETUP.md](SUPABASE_SETUP.md) and [DEPLOYMENT.md](DEPLOYMENT.md).

No password is written to local storage or application logs. The Supabase SDK persists and refreshes its session using its standard Auth behavior. `VITE_USE_MOCK` only switches domain CRUD; authentication remains real Supabase Auth.
