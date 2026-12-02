# Dabbawala – Backend Integration Guide

**Historical contract:** endpoint listings and samples below predate the approved architecture in `PHASE1_ARCHITECTURE.md` and are not the current implementation contract. Normal CRUD now uses direct Supabase access under RLS; Express is limited to the approved Dijkstra optimization and authorized route-run persistence API. Use the Phase 1 document for the current request shape and rules.

Keep any Supabase secret/service-role key on a trusted server only.
This file is retained only as a record of the older UI/backend proposal. It includes obsolete CRUD routes and comparison metrics.

All frontend API code lives in `src/services/`. UI components never call `fetch` directly.
Authentication now uses Supabase Auth; see [`AUTH_INTEGRATION.md`](AUTH_INTEGRATION.md).

---

## 1. Current mock/real behavior

`VITE_USE_MOCK=true` selects the existing mock domain services. `VITE_USE_MOCK=false` uses Supabase directly for CRUD and calls Express for optimization. The endpoint guidance in this historical document is superseded by `PHASE1_ARCHITECTURE.md`.

## 2. Switching the existing services to the real Express API (current behavior)

1. Copy `.env.example` to `.env`.
2. Set:

   ```env
   VITE_USE_MOCK=false
   VITE_API_BASE_URL=http://localhost:5000/api
   ```

3. Restart `npm run dev` (Vite reads `.env` only at start-up).
4. The UI shows no mode label. To confirm the switch, open the browser developer tools (Network tab) and check that
   requests go to your API.

No component changes are needed. Each service file (`locationService.js`, `tiffinService.js`,
`collectorService.js`, `optimizationService.js`, `historyService.js`) contains one line per call:
`USE_MOCK ? mockDb... : request(...)`.

**CORS:** the Vite dev server runs on `http://localhost:5173`, so the Express app must allow that origin
(for example `app.use(cors({ origin: 'http://localhost:5173' }))`).

---

## 3. Conventions for the current Express API

| Topic | Rule |
| --- | --- |
| Format | JSON in, JSON out. `Content-Type: application/json`. |
| Field names | `snake_case`, identical to the database columns in the PDF. |
| IDs | Integers. The UI displays them as `T12` (tiffin) and `C3` (collector). |
| Time | All durations are **whole minutes**. `deadline_min` and `arrival_min` are minutes after the run starts. |
| Connections | Treated as **two-way** by the UI (an edge A–B can be used B→A). Tell the frontend if the graph is directed. |
| `blocked` | Send `true/false` (`0/1` also works). The frontend converts to boolean. |
| Dates | ISO 8601 string, e.g. `"2026-11-23T10:05:00.000Z"`. |
| Success codes | `200` for reads and updates, `201` for creates (either is accepted), `204` or `200` for deletes. |

### Error format

Any non-2xx response should return:

```json
{ "error": { "message": "Tiffin pickup must be a HOME location.", "details": [ { "field": "pickup_id", "message": "Not a HOME" } ] } }
```

Only `error.message` is required; the frontend shows it to the user as-is, so keep it readable.
`details` is optional. These shapes are also tolerated: `{ "message": "..." }` and `{ "error": "..." }`.

Suggested status codes: `400` validation, `404` not found, `409` conflict (duplicate, or deleting something still in use), `500` unexpected.

---

## 4. Legacy/current Express endpoints and data shapes

`PDF` = listed in the system design. `PROPOSED` = needed by the UI but not in the PDF.

### 3.1 Locations

| Method | Path | Source | Purpose |
| --- | --- | --- | --- |
| GET | `/api/locations` | PDF | List all locations |
| POST | `/api/locations` | PDF | Add a location |
| PUT | `/api/locations/:id` | PROPOSED | Edit a location |
| DELETE | `/api/locations/:id` | PROPOSED | Delete a location |

**Location object**

```json
{ "id": 1, "name": "Borivali West Home", "type": "HOME", "x": 50, "y": 200 }
```

- `type`: `"HOME" | "STATION" | "OFFICE"`
- `x`, `y`: numbers between 20 and 880 (x) / 20 and 540 (y). They only position the node in the SVG diagram; they are not real coordinates.

**POST / PUT body:** `{ "name": "...", "type": "HOME", "x": 120, "y": 240 }` → returns the saved location.

**DELETE rules (PROPOSED):** delete the location's edges as well. If tiffins or collectors still reference the location,
respond `409` with a message such as `"Borivali Stn is used by 2 tiffin orders and 1 collector. Remove those first."`

### 3.2 Connections (edges)

| Method | Path | Source | Purpose |
| --- | --- | --- | --- |
| GET | `/api/edges` | PDF | List all connections |
| POST | `/api/edges` | PDF | Add a connection |
| PUT | `/api/edges/:id` | PDF (block/unblock), PROPOSED (full edit) | Update a connection |
| DELETE | `/api/edges/:id` | PROPOSED | Delete a connection |

**Edge object**

```json
{ "id": 29, "from_id": 16, "to_id": 17, "time_min": 38, "mode": "TRAIN", "blocked": false }
```

- `mode`: `"WALK" | "CYCLE" | "TRAIN"`

**POST body:** `{ "from_id": 16, "to_id": 17, "time_min": 38, "mode": "TRAIN" }`

**PUT body:** any subset of the fields. Blocking a road sends only `{ "blocked": true }`; unblocking sends `{ "blocked": false }`.
The server should respond with the full updated edge.

The UI prevents duplicate connections between the same two locations (in either direction) and self-loops; the server should also return `409` / `400`.

### 3.3 Collectors

| Method | Path | Source |
| --- | --- | --- |
| GET | `/api/collectors` | PDF |
| POST | `/api/collectors` | PDF |
| PUT | `/api/collectors/:id` | PROPOSED |
| DELETE | `/api/collectors/:id` | PROPOSED |

```json
{ "id": 1, "name": "Ramesh Bhosale", "capacity": 5, "start_location_id": 16 }
```

`capacity` is a positive integer. `start_location_id` may be any location (home, station or office).
POST / PUT body: `{ "name", "capacity", "start_location_id" }`.

### 3.4 Tiffins

| Method | Path | Source |
| --- | --- | --- |
| GET | `/api/tiffins` | PDF |
| POST | `/api/tiffins` | PDF |
| PUT | `/api/tiffins/:id` | PROPOSED |
| DELETE | `/api/tiffins/:id` | PDF |

```json
{ "id": 1, "pickup_id": 1, "dest_id": 19, "deadline_min": 150, "status": "PENDING" }
```

- `pickup_id` must reference a `HOME`; `dest_id` must reference an `OFFICE` (respond `400` otherwise – this is test **T12** in the PDF).
- `status`: `"PENDING" | "ASSIGNED" | "DELIVERED"`. The UI never sends `status`; new tiffins should default to `PENDING`.
- POST / PUT body: `{ "pickup_id", "dest_id", "deadline_min" }`. The `id` is generated by the server.

### 3.5 Sample data

`POST /api/seed` is listed in the system design, but the **frontend does not call it**: it has no sample data and no
"load sample data" button. The backend team can skip it or keep it for their own testing.

### 3.6 Optimise

`POST /api/optimize` (PDF)

**Request:** body is `{}`. The backend reads locations, edges, tiffins and collectors from the database (as shown in the PDF's flow). Extra options (e.g. `{ "use_two_opt": true }`) can be added later without breaking the UI.

**Response – the optimisation result** (all fields below are used by the UI):

```json
{
  "run_id": 3,
  "created_at": "2026-11-23T10:05:00.000Z",
  "summary": {
    "naive_time": 690,
    "optimized_time": 554,
    "saved_min": 136,
    "saved_percent": 19.7,
    "collectors_used": 4,
    "tiffins_assigned": 18
  },
  "routes": [
    {
      "collector_id": 1,
      "collector_name": "Ramesh Bhosale",
      "start_location_id": 16,
      "tiffin_ids": [1, 16, 3, 2, 4],
      "tiffin_count": 5,
      "total_time": 166,
      "naive_time": 198,
      "stops": [
        { "stop_order": 0, "location_id": 16, "arrival_min": 0,   "action": "START",  "tiffin_ids": [] },
        { "stop_order": 1, "location_id": 1,  "arrival_min": 8,   "action": "PICKUP", "tiffin_ids": [1, 16] },
        { "stop_order": 7, "location_id": 17, "arrival_min": 104, "action": "VIA",    "tiffin_ids": [] },
        { "stop_order": 8, "location_id": 20, "arrival_min": 112, "action": "DROP",   "tiffin_ids": [4] }
      ]
    }
  ],
  "warnings": [
    { "tiffin_id": 1, "collector_id": 1, "dest_id": 19, "arrival_min": 152, "deadline_min": 150, "delay_min": 2 }
  ]
}
```

(The values are only an illustration of the shape. The `stops` array is shortened.)

**Field notes**

| Field | Required | Notes |
| --- | --- | --- |
| `run_id` | yes | The saved run's id (the `runs.id` column). |
| `created_at` | yes | ISO date. |
| `summary.naive_time` / `optimized_time` | yes | Totals across **all collectors** (sum of the per-route times). |
| `summary.saved_min` / `saved_percent` | recommended | If omitted the frontend computes `naive − optimized` and the percentage. `saved_percent` is a number such as `19.7` (not `0.197`). Values may be zero or negative; the UI shows what it receives. |
| `summary.collectors_used` / `tiffins_assigned` | recommended | Frontend falls back to counting `routes`. |
| `routes[]` | yes | One per collector that received tiffins (matches the `routes` table). |
| `routes[].naive_time` | optional | Shown on the collector card when present. |
| `routes[].stops[]` | yes | Maps to the `route_stops` table (`stop_order`, `location_id`, `arrival_min`). The UI sorts by `stop_order`. |
| `stops[].action` | **PROPOSED** | `START` (starting point), `PICKUP` (collects `tiffin_ids`), `DROP` (delivers `tiffin_ids`), `VIA` (passing through while following a shortest path). If you do not track this, send `PICKUP`/`DROP` for stops that matter and `VIA` for the rest. |
| `stops[].tiffin_ids` | optional | Tiffins picked up or dropped at that stop. |
| `routes[].path_location_ids` | optional | Full ordered list of location ids walked (from Dijkstra's path rebuild). If absent, the map joins the `stops` in order. **Send it if `stops` only lists key stops and not every location passed through**, otherwise the highlighted line would jump across the diagram. |
| `warnings[]` | yes (use `[]` if none) | One entry per tiffin that misses its deadline (PDF test **T8**). `delay_min` is optional (computed as `arrival_min − deadline_min`). `collector_id` is needed to flag the right collector card. |

If the optimisation cannot run, return an error (section 2), for example `400 { "error": { "message": "No tiffin orders to optimise." } }` (PDF test **T7**), or a message for unreachable locations (PDF test **T4**).

The UI validates that locations, tiffins and collectors exist **before** calling the endpoint, but the server must still validate.

### 3.7 Run history

| Method | Path | Source |
| --- | --- | --- |
| GET | `/api/runs` | PDF |
| GET | `/api/runs/:id` | PDF |

**GET /api/runs** – newest first is preferred (the UI also sorts):

```json
[
  {
    "id": 3,
    "created_at": "2026-11-23T10:05:00.000Z",
    "tiffin_count": 18,
    "collector_count": 4,
    "naive_time": 690,
    "optimized_time": 554,
    "saved_min": 136,
    "saved_percent": 19.7
  }
]
```

**GET /api/runs/:id** – the **same shape as the `POST /api/optimize` response** (section 3.6), so that "Open in Route Results" can reuse the existing page.
The frontend also loads the most recent run on start-up (`GET /api/runs`, then `GET /api/runs/:id` for the newest) so the Results page shows the last plan after a refresh.

---

## 4. What the frontend does **not** do

- The backend route endpoint uses Dijkstra only between admin-ordered stops. It does not assign collectors or order delivery stops.
- Mock mode only stores what the user enters (locations, connections, orders, collectors). It cannot optimise: the
  optimise call returns an error saying the backend is needed, and run history is empty.

## 5. Quick integration checklist

- [ ] CORS allows `http://localhost:5173`.
- [ ] `GET` endpoints return arrays of the objects in section 3.
- [ ] Location `x`/`y` values are inside the allowed range, so the UI can draw them.
- [ ] Errors use `{ "error": { "message": "..." } }`.
- [ ] `POST /api/optimize` returns `run_id`, `summary`, `routes[].stops[]`, `warnings[]`.
- [ ] `GET /api/runs/:id` returns the same shape as optimise.
- [ ] Agree on the **PROPOSED** items: PUT/DELETE for locations, collectors, tiffins, DELETE for edges, `stops[].action`, `path_location_ids`.
- [ ] Set `VITE_USE_MOCK=false` and test each page.
