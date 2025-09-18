## Booking App – Monorepo Guide

This repository contains a full-stack booking application with separate packages for the backend (Node/Express/Prisma) and frontend (React/Vite).

- Backend: `booking-backend`
- Frontend: `booking-frontend`

The app supports timezone-aware slot generation, bookings stored in milliseconds since epoch (BigInt), and optional email confirmations via SMTP (Gmail supported).

### Prerequisites

- Node.js 18+
- npm 9+
- MySQL database (or compatible) and a `DATABASE_URL`

## Backend (booking-backend)

### Environment variables
Create `booking-backend/.env` with at least:

```env
DATABASE_URL="mysql://USER:PASS@HOST:PORT/DBNAME"

# Clinic scheduling
CLINIC_TZ="UTC"            # Default timezone used to generate working-day slots
CLINIC_DAYS_AHEAD=90        # How many days ahead to generate

# SMTP (optional, for confirmation emails)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your@gmail.com
SMTP_PASS=your_app_password   # Gmail App Password (not your regular password)
MAIL_FROM="Clinic <your@gmail.com>"
```

Gmail setup: enable 2FA on your Google account, then create an App Password for "Mail" and use it as `SMTP_PASS`.

### Install

```bash
cd booking-backend
npm install
```

### Database schema and migrations

This project stores booking `time` as milliseconds since epoch (BigInt) to avoid timezone issues.

If you are initializing a fresh database:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

If you are upgrading an existing database that previously used `DateTime` for `Booking.time`, create and apply a migration to convert to BigInt:

```bash
# Create a migration shell (edit SQL before applying)
npx prisma migrate dev --name time_bigint_ms --create-only

# Edit the generated prisma/migrations/*/migration.sql to:
# 1) add BIGINT column time_ms
# 2) backfill with FLOOR(UNIX_TIMESTAMP(time) * 1000)
# 3) drop unique index on old time, drop old column, rename time_ms -> time
# 4) recreate unique index on time

# Apply the migration
npx prisma migrate dev

# Regenerate the client
npx prisma generate
```

Windows note: If `npx prisma generate` fails with a DLL lock error, stop the backend (kill Node), run your terminal as Administrator once, and try:

```powershell
taskkill /F /IM node.exe 2>$null
Remove-Item -Recurse -Force node_modules\.prisma\client 2>$null
npx prisma generate
```

### Run (development)

```bash
npm run dev
# Server runs at http://localhost:5000
```

### API overview

- `GET /api/patient/days?ahead=90` → `{ days: number[], slotMinutes: number }`
  - `days` are midnight (00:00) timestamps in milliseconds (UTC) for available weekdays that still have at least one free slot.
- `GET /api/patient/slots?date=MS_SINCE_EPOCH` → `{ date: string, times: number[], slotMinutes: number }`
  - `times` are slot start times in milliseconds since epoch (UTC). The client renders them in the viewer’s timezone.
- `POST /api/patient/book` body:

```json
{
  "first_name": "John",
  "last_name": "Doe",
  "dob": "1980-01-01",
  "email": "john@example.com",
  "phone_number": "+1234567890",
  "time": 1737062400000,
  "timezone": "America/New_York"
}
```

Response: `{ "success": true, "bookingId": 123 }`

- Admin
  - `GET /api/admin/appointments` → `{ appointments: Array<Booking> }` with `time` serialized as a number (ms)

## Frontend (booking-frontend)

### Environment variables (optional)

Create `booking-frontend/.env` if you need to change API base:

```env
VITE_API_BASE=http://localhost:5000/api
```

Defaults to `http://localhost:5000/api` if not provided.

### Install

```bash
cd booking-frontend
npm install
```

### Run (development)

```bash
npm run dev
# App runs at http://localhost:5173
```

### Build

```bash
npm run build
npm run preview
```

## End-to-end quick start

1) Start database and set `booking-backend/.env`.
2) Backend:
   - `cd booking-backend && npm install`
   - `npx prisma migrate dev` (and `npx prisma generate` if needed)
   - `npm run dev` (http://localhost:5000)
3) Frontend:
   - `cd booking-frontend && npm install`
   - `npm run dev` (http://localhost:5173)
4) Book a slot in the UI. If SMTP envs are set, a confirmation email will be sent.

## Troubleshooting

- No slots visible:
  - Ensure `CLINIC_TZ` is correct and that you’re not filtering out weekends unintentionally.
  - Verify DB has no conflicting bookings for those ms values.

- “Requested time is not a valid slot”:
  - The chosen time must match slot boundaries (e.g., every 30 minutes). The backend validates by comparing `Date.getTime()`.

- Emails not sending:
  - Use Gmail App Password (with 2FA) or another SMTP; verify `SMTP_*` vars and `MAIL_FROM`.

- `prisma generate` DLL error on Windows:
  - Stop Node processes, remove `.prisma/client`, run as Administrator once, regenerate.


## Architecture and Implementation Details

### High-level architecture
- **Backend**: Node.js, Express 5, Prisma ORM (MySQL). Exposes REST endpoints under `/api`. Timezone-agnostic storage: all appointment times are stored as milliseconds since epoch (`BIGINT`) to eliminate DST/offset ambiguity.
- **Frontend**: React (Vite) + MUI. Consumes the REST API, handles user timezone presentation, and orchestrates a two-step booking flow.

### Data model
- `Booking` table:
  - `id` (autoincrement)
  - `first_name`, `last_name`, `dob`, `email`, `phone_number`
  - `time` (`BIGINT`) — slot start time in ms since epoch (UTC)
  - `createdAt`, `updatedAt`
  - `@@unique([time])` ensures a slot cannot be double-booked

### Scheduling logic
- Working hours: 09:00–17:00 local clinic time, Monday–Friday.
- Slot size: 30 minutes.
- Generation: slots are computed per day in clinic timezone and represented as UTC timestamps (ms). Weekends are skipped.
- Availability: endpoints generate a candidate set and subtract existing bookings from the DB within the window.

### Timezone handling
- Storage: always milliseconds (UTC) in the database.
- Display: frontend converts ms → `Date` and formats in the viewer’s chosen timezone.
- Emails: when SMTP is configured, confirmation emails include the time formatted in either the user-provided `timezone` or the clinic default (`CLINIC_TZ`).

### Validation and safety
- Request validation with Zod on the backend.
- Slot validity check: booking requests must match an existing generated slot boundary.
- Race conditions: avoided by DB unique constraint on `Booking.time` (conflicting inserts return 409).

### Admin
- Simple listing endpoint `/api/admin/appointments` returns all appointments ordered by time. `time` is serialized as number (ms).

### Frontend flow
- Step 1: Choose date and time.
  - Fetch available days (`/patient/days`) and times for a selected date (`/patient/slots?date=...`).
- Step 2: Enter details and submit.
  - Post to `/patient/book`. On success, navigate to confirmation.
- API base URL is configurable via `VITE_API_BASE`.

### Assumptions
- Clinic operates weekdays only (no weekends).
- Fixed slot duration (30 minutes) and business hours (09:00–17:00). These can be made configurable in future.
- A single location/timezone per deployment (`CLINIC_TZ`).

### Key decisions and rationale
- **Milliseconds (`BIGINT`) for time**: avoids DST pitfalls and DB timezone conversions; easy client rendering across timezones.
- **Unique constraint on time**: simplest reliable mechanism to prevent double-booking.
- **Optional SMTP**: app functions without email; if configured, emails are fire-and-forget to not impact booking latency.

## Production deployment

### Backend
- Ensure environment variables and database are configured; run migrations and generate Prisma client:

```bash
cd booking-backend
npm install
npx prisma migrate deploy
npx prisma generate
```

- Option A: run with ts-node (simple):

```bash
npm run dev
```

- Option B: compile then run with Node (recommended):

```bash
npx tsc -p tsconfig.json
node dist/server.js
```

- For process management in production, consider `pm2` or a systemd service.

### Frontend

```bash
cd booking-frontend
npm install
npm run build
# Serve the contents of booking-frontend/dist with any static web server
```

- During local development, the frontend dev server proxies to the backend via `VITE_API_BASE`.


