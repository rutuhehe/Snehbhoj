# Snehbhoj

**स्नेहbhoj Route Optimizer** — *Smarter Routes. Faster Deliveries.*

The frontend for an MCA Data Structures and Algorithms group project. It lets a user build a small
delivery network (homes, railway stations, offices), enter tiffin orders and collectors, and request route
optimisation. The approved routing design uses Dijkstra between admin-ordered stops; it does not assign
collectors or choose the order of multiple delivery stops.

The app also presents a bilingual (English / हिन्दी) Snehbhoj homepage and About section inspired by Mumbai's Dabbawala network using the included
campaign artwork. The language switcher localizes the shared navigation, dashboard, management
forms and tables, route results, dialogs, status labels and run history.

> **Scope:** this repository currently contains the React + Vite frontend. Supabase schema setup is documented in
> [SUPABASE_SETUP.md](SUPABASE_SETUP.md). Normal CRUD and Auth use the Supabase browser client when
> `VITE_USE_MOCK=false`; the Express API in `backend/` handles Dijkstra optimization and route persistence.

## Run it

Requires Node.js 18+.

```bash
npm install
npm run dev
```

Open the URL Vite prints (normally http://localhost:5173), then use **Maps → Manage network** to add locations.

Other scripts: `npm run build` (production build into `dist/`) and `npm run preview`.

## Mock mode and the real API

| Setting | Meaning |
| --- | --- |
| `VITE_USE_MOCK=true` (local development default only) | Domain CRUD uses browser `localStorage`; real Supabase Auth is still required to sign in. Production builds always use real services. |
| `VITE_USE_MOCK=false` | Uses Supabase directly for CRUD and Auth; calls the Express API at `VITE_API_BASE_URL` for optimization. |

Copy `.env.example` to `.env`, set the Supabase URL and publishable key, then restart `npm run dev`.
For the local Express API, set the same Supabase URL and publishable key in `backend/.env`, then run `npm run dev` from `backend/`.
Do not use a Supabase secret/service-role key in either file.
Deployment settings are in **[DEPLOYMENT.md](DEPLOYMENT.md)**. The approved database, auth and route contract is in
**[PHASE1_ARCHITECTURE.md](PHASE1_ARCHITECTURE.md)**.

**Important:** the app has no sample data. In mock mode, *Optimise Routes* cannot calculate routes, so Route Results and
Run History stay empty until the real backend is connected.

## Maps and route display

The **Maps**, **Map Setup**, Dashboard and Admin dashboard use React Leaflet with OpenStreetMap tiles. The map displays
saved locations that have both `latitude` and `longitude`; locations missing either field are listed rather than assigned
invented coordinates. Admins and applicants can click the map to fill geographic coordinates. Location names and
addresses remain explicit form fields. Customer address submissions and collector network reports remain unverified
until an admin approves them.

Route Results displays the ordered `path_location_ids` produced by the backend Dijkstra/Min-Heap implementation.
OpenRouteService (ORS) requests shortest road geometry and road distance/time estimates through those graph-ordered
coordinates. It does not choose stops or replace Dijkstra's graph travel cost. If coordinates, the ORS API key, or an ORS
route are unavailable, the map reports that road geometry is unavailable while preserving the Dijkstra result.
OpenStreetMap attribution is shown on the map; check the OpenStreetMap tile usage policy before operating a high-traffic
production deployment.

Saved connection lines represent graph edges and their `time_min` weights, not road directions. The ORS road overlay is
clearly separated from the Dijkstra graph cost and is shown only when ORS returns geometry.

## Deploying

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for Vercel and Render steps.

## Pages

| Page | What it does |
| --- | --- |
| Dashboard | Illustrated dabbawala campaign trail, English/Hindi switch, overview cards, network map, latest optimisation |
| Maps | OpenStreetMap tiles, saved geolocated network markers/connections, customer address submissions, collector network reports |
| Map Setup | Manage verified locations/connections, review submissions, block or unblock connections, and select coordinates on the map |
| Tiffin Orders | Customer orders from approved locations; admin assignment; collector status flow: Assigned → Picked Up → In Transit → Delivered |
| Collectors | Add / edit / delete collectors with account status, capacity and start location |
| Route Results | Admin order assignments and ordered stops, Dijkstra results, colored collector routes and deadline warnings |
| Run History | Admins see all runs; collectors see their assigned runs with route maps and persisted stop details |

## Project structure

```
src/
  components/
    layout/      Sidebar, Header, Footer, PageLayout, Logo
    dashboard/   ImageTrail (campaign poster cards)
    common/      Button, Modal, ConfirmDialog, FormField, StatusBadge, EmptyState,
                 LoadingState, StatCard, Banner, Icon
    map/         LeafletMap, NetworkSubmissions, NetworkMap (SVG), RouteMap, MapLegend
    locations/   LocationForm/Table, ConnectionForm/Table
    tiffins/     TiffinForm, TiffinTable
    collectors/  CollectorForm, CollectorTable
    results/     ComparisonCard, CollectorRouteCard, DeadlineWarnings
  pages/         Dashboard, MapSetup, TiffinOrders, Collectors, RouteResults, RunHistory
  services/      api.js (config + fetch helper), one service per area, mockDb.js (mock backend)
  context/       AppDataContext (shared lists), LanguageContext (react-i18next English/Hindi), ToastContext (messages)
  hooks/         useFormState, useLocationLookup
  utils/         navigation, constants, format helpers, validators
  styles/        variables.css, global.css
```

How the pieces fit:

- **Pages** call **services**; they never use `fetch` or mock data directly.
- **Services** choose mock or real API with one `USE_MOCK` check per call.
- **`mockDb.js`** is the only place that pretends to be a backend (CRUD + basic validation). It contains no routing algorithm.
- Leaflet/OpenStreetMap renders saved coordinates; OpenRouteService adds shortest road geometry to the backend's Dijkstra result.
- Supabase RLS and database triggers enforce role-scoped network review, collector status progression and assignment capacity.

## Light and dark mode

Use the appearance menu in the top bar to choose **Light**, **Dark** or **System**. System is the default and follows
your device preference; manual choices are remembered in the browser. Theme colours are tokens in
`src/styles/variables.css`, so use a token (not a hex value) for backgrounds, text and borders in new styles.

The top-bar language switcher changes the app between English and Hindi. Hindi text uses Noto Sans
Devanagari; campaign poster artwork remains unchanged.

## Tech

React 18, Vite, React Router, React Leaflet, Leaflet, OpenStreetMap, OpenRouteService, Supabase Auth/PostgreSQL, Express.js, plain CSS, SVG and Fetch API.
The browser Supabase client handles authenticated CRUD under RLS; Express verifies Supabase tokens and handles Dijkstra optimization and atomic route-run persistence.

## Database updates and tests

Apply the current schema to the linked Supabase project with `supabase db push`; this includes
`supabase/migrations/20261204120000_network_submissions_and_delivery_progress.sql` for verified location submissions,
delivery status history, capacity enforcement and collector progression. Review the target project before applying
migrations. Run frontend checks with `node --test test/*.test.js` and backend checks with `cd backend && npm test`.
