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

## Google Maps setup

The **Maps**, **Map Setup**, **Dashboard** and route-history/results pages can use the Google Maps JavaScript API and Places autocomplete. Add
`VITE_GOOGLE_MAPS_API_KEY` to `.env`, then enable the Maps JavaScript API, Places API and Routes API for the Google Cloud
project. This is a browser key, so restrict it to your deployed website's HTTP referrers and to only the required APIs;
never put a server or service-role secret in a `VITE_` variable. Saved locations with latitude and longitude appear with
their saved connections; admins can search/click the map to set coordinates. Customers may submit new addresses and
collectors may report missing locations, address corrections or inaccessible connections. These submissions remain
unverified until an admin approves them, and approval is the only submission workflow that can change the master network.
The tiffin order form only offers approved saved homes and offices.

Route Results and Run History draw the persisted `path_location_ids` produced by the backend's own adjacency-list
Dijkstra/Min-Heap calculation. Google Maps only displays that ordered path; it does not calculate the optimizer route.
The map may show an approximate straight-line geographic distance when coordinates are available; travel time comes
from the graph's edge weights. If no saved locations have geographic coordinates, the Maps page displays clearly labeled
illustrative sample locations and sample driving routes. Google driving distances and times apply only to those samples,
not to the configured Dijkstra network or delivery ETAs. A map ID can be
provided as `VITE_GOOGLE_MAPS_MAP_ID`; without one the page uses Google's demo map ID for development. Advanced Markers
require a map ID, and Google does not allow JSON `styles` with map IDs, so the page selects Google's map `colorScheme`
and reinitializes only the map instance when the site theme changes. For a custom warm appearance, configure the map ID
with light and dark Cloud Styling variants. The demo ID is not intended for production.

Sample pickup, sorting and delivery points are explicitly illustrative examples, not verified Dabbawala facilities,
real orders or live tracking. Stored-network connections are shown as straight geographic lines and do not imply road
directions or live tracking.

## Deploying

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for Vercel and Render steps.

## Pages

| Page | What it does |
| --- | --- |
| Dashboard | Illustrated dabbawala campaign trail, English/Hindi switch, overview cards, network map, latest optimisation |
| Maps | Google map, Places search, geolocated saved network markers/connections, customer address submissions, collector network reports |
| Map Setup | Manage verified locations/connections, review submissions, block or unblock connections, map search and coordinate picker |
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
    map/         GoogleNetworkMap, NetworkSubmissions, NetworkMap (SVG fallback), RouteMap, MapLegend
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
- Google Maps is a visualization/search layer; optimizer output always comes from the backend's Dijkstra implementation.
- Supabase RLS and database triggers enforce role-scoped network review, collector status progression and assignment capacity.

## Light and dark mode

Use the appearance menu in the top bar to choose **Light**, **Dark** or **System**. System is the default and follows
your device preference; manual choices are remembered in the browser. Theme colours are tokens in
`src/styles/variables.css`, so use a token (not a hex value) for backgrounds, text and borders in new styles.

The top-bar language switcher changes the app between English and Hindi. Hindi text uses Noto Sans
Devanagari; campaign poster artwork remains unchanged.

## Tech

React 18, Vite, React Router, Supabase Auth/PostgreSQL, Express.js, plain CSS, SVG, Fetch API and Google Maps JavaScript API.
The browser Supabase client handles authenticated CRUD under RLS; Express verifies Supabase tokens and handles Dijkstra optimization and atomic route-run persistence.

## Database updates and tests

Apply the current schema to the linked Supabase project with `supabase db push`; this includes
`supabase/migrations/20261204120000_network_submissions_and_delivery_progress.sql` for verified location submissions,
delivery status history, capacity enforcement and collector progression. Review the target project before applying
migrations. Run frontend checks with `node --test test/*.test.js` and backend checks with `cd backend && npm test`.
