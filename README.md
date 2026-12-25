# The Elysian: Hotel Website & Management Suite

A boutique-hotel website and the complete management system behind it: reservations, front desk, rooms, housekeeping, guests, services, staff rota, inventory, reports and an AI assistant.

**Live demo:** https://hotel-management-system-one-psi.vercel.app
The backend runs on free hosting and sleeps when idle, so the first request can take up to a minute.

## Try the demo

1. **As a guest:** search dates on the home page, open a room, and request a reservation. The price, tax and availability are live.
2. **Behind the desk:** on the confirmation screen choose **Open it at the front desk**. Alternatively, go to **Staff sign in** and press **Enter the demo in one click**. You can also sign in with:

   | Username | Password | Role |
   | --- | --- | --- |
   | `demo` | `Demo@1234` | Hotel manager (Admin), private demo workspace |

3. **Run the hotel:** confirm your reservation and assign a room. Then check in today's starter arrivals (Amara and Lucas), post a restaurant charge, take the payment, check Priya out and print the invoice. Housekeeping then gets a checkout clean to complete and inspect.

### How the demo stays safe

Every demo visitor works in a **private sandbox** that the server enforces; the browser has no say in it:

- The shared sample data (rooms, guests, bookings, staff, stock) is visible to everyone. It cannot be changed or deleted, and the server answers `403` to any attempt.
- Anything a visitor creates (bookings, guests, rooms, tasks, reviews) belongs to their sandbox. Nobody else sees it: other visitors don't, and neither do real staff. It is deleted automatically after 6 hours (MongoDB TTL index).
- Each demo session starts with its own bookings (two arrivals and one departure), two housekeeping tasks and a spa appointment, so every workflow can be tried at once.
- The sandbox comes from the signed token, or, for anonymous visitors, from a random id. Changing the URL or forging a token cannot reach shared data; tests cover both cases.

## Features

**Guest website:** home page with date search, rooms with live availability and stay prices, a room detail page with a booking panel and confirmation, experiences (spa, dining, transfers) with request form, journal, guest stories with a review form, newsletter sign-up.

**Management suite:**

| Area | What works |
| --- | --- |
| Dashboard | Occupancy, arrivals, departures and takings from live bookings; one-click check-in/out; room board; 14-day revenue chart; items needing attention |
| Reservations | Filters (arriving, in house, departing, upcoming, to confirm, past), search, new front-desk bookings with live room choice and price. In the drawer: confirm, assign or move a room, check in/out, cancel with reason, no-show, delete |
| Folio & invoices | Room nights, charges (restaurant, minibar, parking, itemised services), 10% tax, partial and full payments, balance, printable invoice |
| Rooms | Tonight's status per room, housekeeping status, maintenance log (high/urgent issues take a room out of sale until resolved), create/edit/delete |
| Guests | Search, profiles, stay history, preferences, loyalty points and tiers, booking for a guest |
| Housekeeping | Task board (to do, in progress, awaiting inspection, ready), pass/fail inspection; checkout creates a clean automatically |
| Services & spa | Appointments (complete, cancel, mark paid), catalogue management, spa & gym log |
| Reports | Occupancy by night, revenue by check-out day and room type, service usage, housekeeping performance, stock value (7/30/90 days or custom) |
| Staff & rota | Employees, reviews, leavers and restore; weekly rota grid; shift patterns |
| Inventory | Stock levels, deliveries and usage, reorder view, CSV export |
| Website content | Journal stories (featured story), review moderation |
| AI assistant | Google Gemini answers questions from a server-built snapshot of the data the user can see (needs `API_KEY`; otherwise the page says it is off and shows today's figures) |

**Roles:** Admin (everything), Manager (no staff records or inventory), Staff (front office and services). The server enforces each rule; the interface only hides what a role cannot use.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS (built, no CDN), hash routing |
| Backend | Node.js, Express, Mongoose |
| Database | MongoDB Atlas |
| Auth | JWT access + refresh tokens, roles, login rate limiting, account lockout |
| Security | Helmet, CORS allow-list, validation, rate limits, demo sandbox plugin |
| Tests | Jest, Supertest, mongodb-memory-server; end-to-end smoke script |
| Hosting | Vercel (frontend), Render (backend) |

## Run locally

Requires Node.js 18+ and MongoDB (local, or an Atlas connection string).

```bash
# 1. Backend
cd backend
cp .env.example .env      # fill in MONGO_URI and JWT_SECRET
npm install
npm run seed              # sample data + demo, admin and manager accounts
npm start                 # http://127.0.0.1:5000/api/health

# 2. Frontend (second terminal, repository root)
cp .env.example .env.local
npm install
npm run dev               # http://localhost:3000
```

## Demo data and the seeder

`npm run seed` is **safe to run against a database that already holds real data**:

- It upserts sample records by a stable key (`demoKey`) and **never deletes anything**. Running it again refreshes the sample data (dates move so that "today's arrivals" stay current) without creating duplicates.
- Records that are not sample data are left alone. If a sample room number or email is already taken by a real record, that sample record is skipped.
- `admin` and `manager` are created only if they do not exist. Their passwords come from `SEED_ADMIN_PASSWORD` / `SEED_MANAGER_PASSWORD`, or are generated and printed once. The public `demo` account is always `demo` / `Demo@1234` and can only ever work inside sandboxes.
- If the database has older index definitions, the seeder lists the indexes it would change and stops without writing. Run `npm run seed -- --sync-indexes` after reviewing them.

| Command | Effect |
| --- | --- |
| `npm run seed:check` | Report what would change; writes nothing |
| `npm run seed` | Create or refresh sample data |
| `npm run seed -- --sync-indexes` | Update index definitions first, then seed |
| `npm run seed:remove` | Delete **only** sample records and the demo account (asks for `--yes`) |
| `npm run seed:purge` | Delete all visitor sandbox records now instead of waiting for expiry (asks for `--yes`) |

## Tests

```bash
cd backend
npm test          # 39 tests: auth, roles, rooms, guests, bookings lifecycle, payments, sandbox isolation, seeder safety
npm run smoke     # 40 end-to-end checks over HTTP against an in-memory database, covering every screen's API calls
cd .. && npm run build
```

## Deploying

- **Database:** MongoDB Atlas. Put the database name in the connection string (`.../elysian_hotel`), otherwise data lands in `test`.
- **Backend (Render):** root `backend`, build `npm install`, start `npm start`. Environment: `MONGO_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `NODE_ENV=production`, `CORS_ORIGINS` (frontend URL), `DEMO_MODE=true` for the public portfolio, optionally `DEMO_REFRESH_ON_START=true` and `API_KEY`. Then run `npm run seed` once (from a Render shell, or locally with the Atlas URI).
- **Frontend (Vercel):** framework Vite, output `dist`. Set `VITE_API_BASE_URL=https://<backend>.onrender.com/api`. Production builds without it fall back to the portfolio backend, never to localhost.

## Project layout

```
backend/              Express API: routes, controllers, models, middleware, seeder, tests
  utils/demoSandbox.js  Sandbox plugin: visibility, write protection, expiry
  services/             availability, demo seed and starter data, AI snapshot
pages/public/         Guest website
pages/admin/          Management suite
components/ui.tsx     Design system (buttons, fields, drawers, badges, states)
components/admin/     Shell, booking drawer, new booking, charts
lib/                  API client, router, formatting, types, data hooks
```
