# VibeMap — Aesthetic Spot & Hangout Radar

> *Discover spots by their vibe, not just their star rating.*

Full-stack dark-mode social map built from the VibeMap PRD:
- **Backend:** `Node.js` + `Express` + `TypeScript` + `Socket.IO` + `bcrypt` + `JWT` + `zod`
- **Database:** `PostgreSQL` + `PostGIS` (`GEOGRAPHY(Point, 4326)` + `GIST` index) with an automatic zero-setup **local JSON geospatial store** fallback (using exact Haversine distance in meters) when `DATABASE_URL` is not configured.
- **Frontend:** `React` + `TypeScript` + `Vite` + `Tailwind CSS` + `Leaflet` (*CartoDB Dark Matter*) + `socket.io-client`
- **Phase 2 ML:** Optional Python `scikit-learn` `RandomForestRegressor` microservice (`ml/vibe_score_service.py`)

---

## Quick Start (Zero-Setup Local Mode)

```bash
# 1. Install dependencies
npm --prefix server install
npm --prefix client install

# 2. Start the backend (http://localhost:4000)
npm run dev:server

# 3. In a second terminal, start the frontend (http://localhost:5173)
npm run dev:client
```

**Demo Account:**
- Email: `aarav@vibemap.demo`
- Password: `vibemap123`

12 aesthetic Navi Mumbai & Mumbai spots (Jewel of Navi Mumbai, Seawoods Lake, Vashi Mini Seashore, Parsik Hill, Marine Drive, Carter Road, Kala Ghoda, and more) are pre-seeded automatically!

---

## Running with PostgreSQL + PostGIS

```bash
# 1. Create database and load schema + seed spots
psql "$DATABASE_URL" -f server/db/schema.sql
psql "$DATABASE_URL" -f server/db/seed.sql

# 2. Configure server/.env
cp server/.env.example server/.env
# Set DATABASE_URL=postgres://user:pass@host:5432/vibemap

# 3. Start backend & frontend
npm run dev:server
npm run dev:client
```

---

## Optional Phase 2 ML Vibe Score Service

```bash
pip install flask scikit-learn numpy
python ml/vibe_score_service.py
```

Set `ML_SERVICE_URL=http://localhost:5001` in `server/.env`. If the ML service is offline, the API gracefully falls back to its built-in dynamic time-of-day + pulse decay scorer.

---

## REST API & Socket Events

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service status, storage mode (`postgis` / `local`), online count |
| `POST` | `/api/auth/register` | No | Create account (`bcrypt` + `JWT`) |
| `POST` | `/api/auth/login` | No | Login + receive JWT |
| `GET` | `/api/auth/me` | Yes | Current user profile |
| `GET` | `/api/spots/nearby` | No | `?lat=19.03&lng=73.01&radius=5000&tag=sunset` |
| `GET` | `/api/spots/bookmarks` | Yes | Saved spots for current user |
| `GET` | `/api/spots/mine` | Yes | Spots created by current user |
| `POST` | `/api/spots` | Yes | Pin a new aesthetic spot (broadcasts `spot:created`) |
| `GET` | `/api/spots/:id` | No | Spot details + recent check-ins + vibe breakdown |
| `DELETE` | `/api/spots/:id` | Yes | Delete spot (creator only, broadcasts `spot:deleted`) |
| `POST` | `/api/spots/:id/checkin` | Yes | Post live crowd pulse (broadcasts `spot:pulse`) |
| `POST` | `/api/spots/:id/bookmark` | Yes | Toggle bookmark |

**Socket.IO Events:**
- `spot:created` — New pin pops onto all connected maps immediately
- `spot:pulse` — Pin glow color, vibe score badge & live feed update in real time
- `spot:deleted` — Removes deleted pin across open maps
- `radar:count` — Live count of connected radar explorers
