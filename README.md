# Dabbawala

**Dabbawala Route Optimizer** — *Smarter Routes. Faster Deliveries.*

The frontend for an MCA Data Structures and Algorithms group project. It lets a user build a small
delivery network (homes, railway stations, offices), enter tiffin orders and collectors, and request route
optimisation. The approved routing design uses Dijkstra between admin-ordered stops; it does not assign
collectors or choose the order of multiple delivery stops.

The app also presents a bilingual (English / हिन्दी) Mumbai Dabbawala homepage and About section using the included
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
Deployment settings are in **[DEPLOYMENT.md](DEPLOYMENT.md)**. The approved database, auth and route contract is in
**[PHASE1_ARCHITECTURE.md](PHASE1_ARCHITECTURE.md)**.

**Important:** the app has no sample data. In mock mode, *Optimise Routes* cannot calculate routes, so Route Results and
Run History stay empty until the real backend is connected.

## Google Maps setup

The **Maps** page uses the Google Maps JavaScript API, Places autocomplete and Routes directions. Add
`VITE_GOOGLE_MAPS_API_KEY` to `.env`, then enable the Maps JavaScript API, Places API and Routes API for the Google Cloud
project. Restrict the browser key to your deployed website's HTTP referrers and to only those APIs. A map ID can be
provided as `VITE_GOOGLE_MAPS_MAP_ID`; without one the page uses Google's demo map ID for development. Advanced Markers
require a map ID, and Google does not allow JSON `styles` with map IDs, so the page selects Google's map `colorScheme`
and reinitializes only the map instance when the site theme changes. For a custom warm appearance, configure the map ID
with light and dark Cloud Styling variants. The demo ID is not intended for production.

The shown pickup, sorting and delivery points are explicitly illustrative examples, not verified Dabbawala facilities,
real orders or live tracking. The existing network data contains diagram coordinates rather than geographic coordinates,
so no real order locations or optimized delivery routes are implied. Google driving distances and times, when available,
are estimates between those sample points only.

## Deploying

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for Vercel and Render steps.

## Pages

| Page | What it does |
| --- | --- |
| Dashboard | Illustrated dabbawala campaign trail, English/Hindi switch, overview cards, network map, latest optimisation |
| Maps | Google map, Places search, location filters, illustrative sample routes and route directions |
| Map Setup | Add / edit / delete locations and connections, block or unblock a road, interactive SVG network map |
| Tiffin Orders | Add / edit / delete orders with validation, filter by status |
| Collectors | Add / edit / delete collectors with capacity and start location |
| Route Results | Admin order assignments and ordered stops, Dijkstra results, collector route cards, route map and deadline warnings |
| Run History | Earlier runs, view details, open a run in Route Results |

## Project structure

```
src/
  components/
    layout/      Sidebar, Header, Footer, PageLayout, Logo
    dashboard/   ImageTrail (campaign poster cards)
    common/      Button, Modal, ConfirmDialog, FormField, StatusBadge, EmptyState,
                 LoadingState, StatCard, Banner, Icon
    map/         NetworkMap (SVG), RouteMap, MapLegend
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
- The Map Setup network remains a plain SVG diagram. The Maps page is a separate Google Maps integration.

## Light and dark mode

Use the appearance menu in the top bar to choose **Light**, **Dark** or **System**. System is the default and follows
your device preference; manual choices are remembered in the browser. Theme colours are tokens in
`src/styles/variables.css`, so use a token (not a hex value) for backgrounds, text and borders in new styles.

The top-bar language switcher changes the app between English and Hindi. Hindi text uses Noto Sans
Devanagari; campaign poster artwork remains unchanged.

## Tech

React 18, Vite, React Router, Supabase JS client dependency, plain CSS, SVG, Fetch API. No UI framework and no map library. Supabase client usage is planned for a later phase.
