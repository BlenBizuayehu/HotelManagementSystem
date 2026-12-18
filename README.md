# Elysian Hotel Management System

A full-stack hotel platform with a public booking website and a staff dashboard for running day-to-day operations.

**Live demo:** https://hotel-management-system-one-psi.vercel.app
Open the portal and sign in with `demo` / `Demo@1234`. The demo account is read-only.
The backend runs on free hosting and sleeps when idle, so the first load can take up to a minute.

## Features

- **Guest booking site:** search room availability by date, browse rooms and services, read news and testimonials.
- **Bookings:** reservations with status flow (pending, confirmed, checked in, checked out), room assignment and invoices.
- **Rooms and housekeeping:** room board with status, housekeeping tasks and maintenance requests.
- **Guests and loyalty:** guest profiles, loyalty tiers and points.
- **HR:** employees, shifts, schedules and performance reviews.
- **Inventory:** stock levels with low-stock alerts and CSV export.
- **Spa, gym and dining:** services and appointments.
- **Reports:** occupancy, revenue, staff performance and service usage.
- **AI assistant:** answers questions about hotel data using the Google Gemini API (needs a server-side key).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, Mongoose |
| Database | MongoDB (Atlas) |
| Auth | JWT access and refresh tokens, role-based access (Admin, Manager, Staff), login rate limiting, account lockout |
| Security | Helmet, CORS allow-list, request validation |
| AI | Google Gemini API, called from the server only |
| Hosting | Vercel (frontend), Render (backend) |

## Run locally

Requires Node.js 18+ and a MongoDB instance.

```bash
# 1. Backend
cd backend
cp .env.example .env      # then fill in MONGO_URI and JWT_SECRET
npm install
npm run seed              # loads sample rooms, guests, bookings, staff and more
npm start

# 2. Frontend (in a second terminal, from the repository root)
cp .env.example .env      # points at the local backend by default
npm install
npm run dev
```

`npm run seed` replaces the contents of the seeded collections. It prints generated passwords for `admin` and `manager` once, or uses `SEED_ADMIN_PASSWORD` and `SEED_MANAGER_PASSWORD` when set.

## Deploying

- **Database:** create a free MongoDB Atlas cluster and copy its connection string.
- **Backend (Render):** root directory `backend`, build command `npm install`, start command `npm start`. Set `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGINS` (your Vercel URL), `NODE_ENV=production` and optionally `API_KEY`. Run `npm run seed` once from a Render shell or locally against the Atlas string.
- **Frontend (Vercel):** set `VITE_API_BASE_URL` to `https://<your-backend>.onrender.com/api`, then deploy.

## Project layout

```
backend/    Express API: routes, controllers, Mongoose models, middleware, seeder
pages/      Screens (landing, booking, dashboard, HR, inventory, ...)
components/ Shared UI components
state/      App-wide state and API calls
services/   AI assistant client
```
