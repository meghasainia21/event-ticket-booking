<div align="center">

# 🎟️ Stubbed — Event Ticket Booking System

**A full-stack ticketing platform with race-condition-safe booking, role-based access and a test-first backend.**

React · TypeScript · Node.js · Express · PostgreSQL · Prisma · JWT · Tailwind CSS · Vitest

![Tests](https://img.shields.io/badge/backend%20tests-98%20passing-brightgreen)
![Tests](https://img.shields.io/badge/frontend%20tests-30%20passing-brightgreen)
![Coverage](https://img.shields.io/badge/backend%20coverage-98%25-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)

![Home page](screenshots/01-home-desktop.png)

<table>
  <tr>
    <td width="33%"><img src="screenshots/03-event-details.png" alt="Event details"/><br/><sub><b>Pick tickets, see the live total</b></sub></td>
    <td width="33%"><img src="screenshots/05-my-bookings.png" alt="My bookings"/><br/><sub><b>Track and cancel bookings</b></sub></td>
    <td width="33%"><img src="screenshots/07-admin-dashboard.png" alt="Admin dashboard"/><br/><sub><b>Admin inventory dashboard</b></sub></td>
  </tr>
</table>

</div>

## Table of contents
[Overview](#overview) · [Assessment checklist](#assessment-requirements-checklist) · [Highlights](#highlights-for-reviewers) · [Features](#features) · [Tech stack](#tech-stack) · [Architecture](#architecture) · [Folder structure](#folder-structure) · [Database](#database-schema) · [API](#api-reference) · [Getting started](#getting-started) · [TDD approach](#test-driven-development-approach) · [Test report](#test-report) · [Screenshots](#screenshots) · [Git & AI co-authorship](#git-workflow-and-ai-co-authorship) · [Design decisions](#design-decisions) · [Known limitations](#known-limitations) · [My AI Usage](#my-ai-usage)

## Overview

Stubbed lets people browse upcoming events, book tickets and cancel bookings, while admins manage events and
inventory. It was built for the Incubyte "Event Ticket Booking System" TDD kata.

The most important property of the system is that **seats can never be oversold**, even when many users try to
book the last tickets at the same instant. That is enforced in the database, not just in application code.

### Quick start

```bash
docker compose up -d                                  # PostgreSQL on port 5433
cd backend && cp .env.example .env                    # then set JWT_SECRET and the 5433 database URLs
npm install && npx prisma generate && npx prisma migrate deploy && npm run seed && npm run dev
# new terminal
cd frontend && npm install && npm run dev             # open http://localhost:5173
```
Demo logins: `admin@example.com` / `Admin@12345` and `user@example.com` / `User@12345`. Full instructions are in [Getting started](#getting-started).

## Assessment requirements checklist

How this project maps to the Incubyte kata:

| Requirement | Status | Where |
|---|---|---|
| Backend REST API in Node.js / TypeScript (Express) | ✅ | `backend/src/` |
| Real database (not in-memory) | ✅ PostgreSQL 16 + Prisma | `backend/prisma/` |
| Register / log in, JWT-secured endpoints, Admin vs User | ✅ | `authService`, `authenticate`, `authorize` |
| Events: create, list upcoming, search (name, venue, category, date range, price range), update, delete | ✅ | `eventRoutes.ts`, `eventService.ts` |
| Bookings: book, add seats (admin), my bookings, cancel | ✅ | `bookingService.ts` |
| Unique event code (create **and** update) | ✅ | `eventService.ts` + DB unique index |
| Tickets are a whole number ≥ 1 and ≤ seats; invalid requests never change seats | ✅ | Zod + atomic `UPDATE` |
| No booking of past events | ✅ | `reserveSeats` checks `startsAt > now()` |
| Booking record: user, event, tickets, total price (price at booking time), timestamp, status | ✅ | `Booking` table |
| Cancel: owner only, before event start, restores seats, never twice | ✅ | `bookingService.cancel` |
| Race-condition safe booking (transactions + atomic updates) | ✅ | `eventRepository.reserveSeats` + concurrency tests |
| SPA with React, Tailwind, HTML5, CSS3 | ✅ | `frontend/` |
| Register/login forms, events dashboard, search & filter | ✅ | `LoginPage`, `RegisterPage`, `HomePage` |
| "Book" with ticket quantity, disabled when sold out or started | ✅ | `EventCard`, `EventDetailsPage` |
| "My Bookings" with Cancel on cancellable bookings | ✅ | `MyBookingsPage` |
| Admin UI: add, update, delete events, add seats | ✅ | `AdminDashboardPage` |
| Test-first backend, high coverage, test report | ✅ | [Test report](#test-report) |
| AI co-authorship on commits + "My AI Usage" section | ✅ | [below](#my-ai-usage) |
| AI chat history in `prompts/` | ✅ | [`prompts/`](prompts/) |
| Live deployed link (optional) | ❌ not deployed | – |

## Highlights for reviewers

| What | Where to look |
|---|---|
| **Atomic, race-safe booking** — one conditional `UPDATE … WHERE seatsAvailable >= n … RETURNING price` inside a transaction | `backend/src/repositories/eventRepository.ts`, `backend/src/services/bookingService.ts` |
| **Concurrency tests** — 12 users racing for 5 seats → exactly 5 succeed; double-cancel fired 6× → seats restored once | `backend/src/tests/bookings.test.ts` |
| **Test-first backend** with tests running against a **real PostgreSQL** (no mocks for the DB) | `backend/src/tests/` |
| **Clean layering** — routes → controllers → services → repositories; thin controllers, all rules in services | `backend/src/` |
| **Security** — bcrypt, pinned-algorithm JWT, role read from DB on every request, Zod validation, Helmet, no user-enumeration on login | `backend/src/middleware/`, `backend/src/services/authService.ts` |
| **Price at time of booking** — total comes from the same SQL statement that reserves the seats | `eventRepository.reserveSeats` |
| **Polished, accessible UI** — loading/empty/error states, confirm dialogs, toasts, responsive | `frontend/src/` |

## Features

**For users**
- Register and log in (JWT sessions)
- Browse upcoming events; search by name or venue; filter by category, date range and price range
- Pick a ticket quantity with a live total and book; booking is disabled for sold-out or already-started events
- "My bookings": status, tickets, total price, booking date; cancel (with confirmation) before the event starts

**For admins**
- Add, edit and delete events
- Add seats to an event
- Inventory table with seats left and sold-out / past indicators

**Business rules enforced**
1. Event codes are unique (create and update)
2. Tickets must be a whole number ≥ 1 and not exceed available seats
3. Rejected requests never change seat counts
4. Past events cannot be booked
5. Each booking stores user, event, tickets, total price, timestamp and status (`CONFIRMED` / `CANCELLED`)
6. Total price uses the ticket price **at booking time**
7. Only the owner can cancel; only before the event starts; never twice
8. Cancelling restores the seats — exactly once, even under concurrent requests

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router 6, Axios, Lucide icons |
| Backend | Node.js, TypeScript, Express, Zod, jsonwebtoken, bcrypt, Helmet, CORS |
| Database | PostgreSQL 16, Prisma ORM (`pg` driver adapter) |
| Testing | Vitest, Supertest, React Testing Library |
| Tooling | ESLint, Prettier, Docker Compose |

## Architecture

```
Browser (React SPA)
      │  JSON over HTTP  (Authorization: Bearer <JWT>)
      ▼
Express API
  route ─► authenticate ─► authorize ─► validate (Zod) ─► controller ─► service ─► repository ─► PostgreSQL
                                                              │                         │
                                                      (thin: HTTP only)        (all business rules)   (only layer that knows Prisma)
```

- **Controllers** translate HTTP ⇄ service calls. No business logic.
- **Services** hold every rule (uniqueness, cancellation policy, error selection) and never touch HTTP.
- **Repositories** are the only code that talks to Prisma / SQL, so the atomic seat query lives in one place.
- **One error handler** turns every failure into `{ "error": { "code", "message", "details?" } }`.

### How overselling is prevented

```sql
UPDATE "Event"
SET    "seatsAvailable" = "seatsAvailable" - :tickets
WHERE  "id" = :eventId
  AND  "seatsAvailable" >= :tickets
  AND  "startsAt" > now()
RETURNING "ticketPrice";
```

1. This is a single atomic statement. PostgreSQL row-locks the event, so concurrent bookings queue up, and each re-checks the *committed* seat count. Two requests can never take the last seat.
2. The price used for the total is the one `RETURNING` hands back from that same statement.
3. The booking row is inserted in the **same transaction**; any failure rolls everything back.
4. If no row matched, nothing changed. The service then works out why (not found / started / sold out / not enough seats) so the user gets a precise error.
5. Cancellation uses the same pattern (`UPDATE … SET status='CANCELLED' WHERE status='CONFIRMED'`), so concurrent cancels restore seats only once.
6. Database `CHECK ("seatsAvailable" >= 0)` is a last line of defence.

## Folder structure

```
event-ticket-booking/
├── backend/
│   ├── prisma/
│   │   ├── migrations/20261212000000_init/migration.sql   # tables, indexes, CHECK constraints
│   │   ├── schema.prisma                                  # User, Event, Booking models
│   │   └── seed.ts                                        # idempotent demo data (admin, user, 12 events)
│   ├── src/
│   │   ├── config/            env.ts (validated env, fails fast) · prisma.ts
│   │   ├── routes/            index · authRoutes · eventRoutes · bookingRoutes
│   │   ├── controllers/       authController · eventController · bookingController
│   │   ├── services/          authService · eventService · bookingService      ← business rules
│   │   ├── repositories/      userRepository · eventRepository · bookingRepository ← DB access
│   │   ├── middleware/        authenticate · authorize · validate · errorHandler
│   │   ├── validators/        auth · event · booking · common  (Zod schemas)
│   │   ├── utils/             errors · jwt · serializers · asyncHandler
│   │   ├── types/             express.d.ts (req.user typing)
│   │   ├── tests/             auth · events · bookings · errorHandling (+ helpers, globalSetup)
│   │   ├── app.ts             Express app (importable by tests)
│   │   └── server.ts          process entry point
│   ├── .env.example
│   ├── vitest.config.ts · tsconfig.json · eslint.config.mjs · .prettierrc
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── pages/             HomePage · EventDetailsPage · LoginPage · RegisterPage
│   │   │                      MyBookingsPage · AdminDashboardPage · NotFoundPage
│   │   ├── components/        Navbar · EventCard · EventImage · SeatsBadge · Modal · ConfirmDialog
│   │   │                      EventFormModal · AddSeatsModal · FormField · Spinner · EmptyState
│   │   │                      ErrorNotice · ProtectedRoute
│   │   ├── layouts/           MainLayout
│   │   ├── context/           AuthContext (JWT session) · ToastContext (notifications)
│   │   ├── services/          api (Axios + interceptors) · authService · eventService · bookingService
│   │   ├── hooks/             useDebounce
│   │   ├── utils/             format · validation · errors
│   │   ├── types/             shared TypeScript types
│   │   ├── tests/             React Testing Library suites
│   │   ├── App.tsx · main.tsx · index.css
│   ├── index.html · vite.config.ts · tailwind.config.js · postcss.config.js
│   └── package.json
│
├── docker/init-test-db.sql    # creates the ticketing_test database on first start
├── docker-compose.yml         # local PostgreSQL 16
├── screenshots/               # real screenshots of the running app
├── prompts/                   # AI chat history (required by the assessment)
├── TEST_REPORT.md
└── README.md
```

## Database schema

| Table | Key columns |
|---|---|
| **User** | `id` (uuid), `name`, `email` *(unique)*, `passwordHash` (bcrypt), `role` (`USER`/`ADMIN`), `createdAt` |
| **Event** | `id` (uuid), `code` *(unique)*, `name`, `description`, `venue`, `category`, `imageUrl`, `startsAt`, `ticketPrice` `DECIMAL(10,2)`, `seatsAvailable` *(CHECK ≥ 0)*, timestamps. Indexes: `startsAt`, `category` |
| **Booking** | `id` (uuid), `userId` → User, `eventId` → Event, `tickets` *(CHECK ≥ 1)*, `totalPrice` `DECIMAL(12,2)`, `status` (`CONFIRMED`/`CANCELLED`), `bookedAt`, `cancelledAt`. Indexes: `userId`, `eventId` |

Money is stored as `DECIMAL`, never floating point. Foreign keys use `RESTRICT`, so booking history is never silently deleted.

## API reference

Base URL: `http://localhost:4000/api` · Success: `{ "data": … }` · Error: `{ "error": { "code", "message" } }`

| Method & path | Access | Body / query | Success | Notable errors |
|---|---|---|---|---|
| `POST /auth/register` | public | `{name, email, password}` | 201 `{token, user}` | 400, 409 `EMAIL_TAKEN` |
| `POST /auth/login` | public | `{email, password}` | 200 `{token, user}` | 401 `INVALID_CREDENTIALS` |
| `GET /auth/me` | user | – | 200 user | 401 |
| `GET /events` | public | `?includePast=true` | 200 upcoming events | – |
| `GET /events/search` | public | `q, name, venue, category, dateFrom, dateTo, minPrice, maxPrice` | 200 events | 400 (inverted ranges) |
| `GET /events/:id` | public | – | 200 event | 404 |
| `POST /events` | admin | event fields | 201 event | 400, 403, 409 `EVENT_CODE_TAKEN` |
| `PUT /events/:id` | admin | any event field except seats | 200 event | 404, 409 `EVENT_CODE_TAKEN` |
| `DELETE /events/:id` | admin | – | 204 | 404, 409 `EVENT_HAS_BOOKINGS` |
| `POST /events/:id/book` | user | `{ "tickets": 2 }` | 201 booking | 400, 404, 409 `SOLD_OUT` / `INSUFFICIENT_SEATS` / `EVENT_STARTED` |
| `POST /events/:id/add-seats` | admin | `{ "seats": 50 }` | 200 event | 400, 403, 404 |
| `GET /bookings/me` | user | – | 200 bookings (newest first) | 401 |
| `POST /bookings/:id/cancel` | owner | – | 200 booking | 403 `NOT_BOOKING_OWNER`, 409 `ALREADY_CANCELLED` / `EVENT_STARTED` |
| `GET /health` | public | – | 200 `{status:"ok"}` | – |

```bash
curl -X POST http://localhost:4000/api/events/<EVENT_ID>/book \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"tickets": 2}'
```

## Getting started

### Prerequisites
Node.js 20+ · npm · Docker Desktop (or a local PostgreSQL 14+)

### 1. Start PostgreSQL
```bash
docker compose up -d
```
> PostgreSQL is exposed on host port **5433** so it does not clash with a database you may already run on 5432.

### 2. Backend
```bash
cd backend
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```
Edit `backend/.env`:
```dotenv
DATABASE_URL=postgresql://ticketing:ticketing@localhost:5433/ticketing?schema=public
TEST_DATABASE_URL=postgresql://ticketing:ticketing@localhost:5433/ticketing_test?schema=public
JWT_SECRET=<a random string of at least 32 characters>
```
Generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run dev                 # http://localhost:4000
```

### 3. Frontend (second terminal)
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173  (proxies /api to the backend)
```

### Demo accounts (created by the seed, development only)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| User | `user@example.com` | `User@12345` |

These are local demo credentials only. Set `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` for anything shared; the seed refuses to run in production without them.

### Environment variables
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection for the app |
| `TEST_DATABASE_URL` | Separate database for tests (**its schema is dropped and rebuilt on each run**) |
| `JWT_SECRET` | Required, ≥ 32 characters; the server refuses to start without it |
| `JWT_EXPIRES_IN`, `BCRYPT_ROUNDS`, `CORS_ORIGIN` | Token lifetime, hash cost, allowed origin |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Seeded admin credentials |
| `VITE_API_URL` *(frontend, optional)* | Backend URL for deployed builds |

## Test-driven development approach

The backend was built test-first (Red → Green → Refactor):

1. **Red** — the backend test suites (`auth`, `events`, `bookings`) were written first, before any implementation existed, and run to confirm they failed.
2. **Green** — the routes, validators, services and repositories were then implemented until all tests passed.
3. **Refactor** — error handling was centralised and covered with extra tests (`errorHandling.test.ts`); lint, types and formatting were cleaned up with the tests green.

The frontend tests were written **after** the UI (not test-first).

Backend tests are integration tests that call the real Express app with Supertest against a **real PostgreSQL database**. The test schema is rebuilt from the committed migration SQL before each run, so the tests exercise the real constraints and indexes.

## Test report

### Run the tests
```bash
cd backend  && npm test                 # 98 tests  (PostgreSQL must be running)
cd backend  && npm run test:coverage    # with coverage
cd frontend && npm test                 # 30 tests
```

### Results (actual run)

| Package | Test files | Tests | Result |
|---|---|---|---|
| Backend (Vitest + Supertest + PostgreSQL 16) | 4 | **98** | ✅ 98 passed, 0 failed |
| Frontend (Vitest + React Testing Library) | 6 | **30** | ✅ 30 passed, 0 failed |
| TypeScript type-check, ESLint, production build | – | – | ✅ clean |

### Backend coverage

| Metric | Overall |
|---|---|
| Statements | **97.96 %** |
| Branches | 93.93 % |
| Functions | 98.57 % |
| Lines | 97.96 % |

All controllers, repositories, routes, validators, authentication and authorization middleware are at or near 100 %. The lowest-covered file is `eventService.ts` (85.7 %), and `config/env.ts` has uncovered lines because they only run when the environment is invalid at start-up.

### Required scenarios and where they are tested

| Scenario | Test file |
|---|---|
| Registration, login, invalid credentials | `auth.test.ts` |
| JWT: missing, malformed, wrong-secret, expired tokens | `auth.test.ts` |
| Admin authorization (user → 403, anonymous → 401) | `auth.test.ts`, `events.test.ts`, `bookings.test.ts` |
| Event create, **duplicate code** (create and update), update, delete | `events.test.ts` |
| Event search: name, venue, category, date range, price range, combined filters, SQL-injection text | `events.test.ts` |
| Invalid ticket quantities (0, negative, fractional, string, null, missing) | `bookings.test.ts` |
| Successful booking, **correct total price**, price at time of booking | `bookings.test.ts` |
| Sold-out event, **past event**, more tickets than available | `bookings.test.ts` |
| **Concurrent bookings** (12 users / 5 seats; 6 users × 2 tickets / 3 seats) | `bookings.test.ts` |
| Cancellation, **unauthorized cancellation**, **double cancellation**, **seat restoration** | `bookings.test.ts` |
| Concurrent double-cancel restores seats exactly once | `bookings.test.ts` |
| Cancel after event start is rejected | `bookings.test.ts` |
| Error handling (Prisma errors, malformed JSON, oversized body, hidden internals) | `errorHandling.test.ts` |

### Mutation check (do the concurrency tests really work?)
I temporarily replaced the atomic `UPDATE … WHERE seatsAvailable >= n` with a naive "read, check, then write" version. The concurrency tests **failed** (12 and 6 bookings succeeded instead of 5 and 1). After restoring the real implementation, all 98 tests passed again. So the tests do detect overselling.

### Full list of tests

**Backend (Vitest + Supertest, real PostgreSQL): 98 tests, all passing**

<details><summary><code>auth.test.ts</code> — 18 tests</summary>

- ✅ POST /api/auth/register > registers a new user, returns a token and never exposes the password hash
- ✅ POST /api/auth/register > stores the password as a bcrypt hash, not plain text
- ✅ POST /api/auth/register > ignores any attempt to self-assign the ADMIN role
- ✅ POST /api/auth/register > normalises email to lower case and rejects duplicates (409)
- ✅ POST /api/auth/register > rejects invalid email with 400
- ✅ POST /api/auth/register > rejects short password with 400
- ✅ POST /api/auth/register > rejects password without a digit with 400
- ✅ POST /api/auth/register > rejects missing name with 400
- ✅ POST /api/auth/login > logs in with valid credentials and returns a JWT with sub and role
- ✅ POST /api/auth/login > rejects a wrong password with 401
- ✅ POST /api/auth/login > gives the same 401 for an unknown email (no user enumeration)
- ✅ POST /api/auth/login > validates the request body (400)
- ✅ JWT authentication & role-based authorization > rejects requests with no token (401)
- ✅ JWT authentication & role-based authorization > rejects a malformed token (401)
- ✅ JWT authentication & role-based authorization > rejects a token signed with the wrong secret (401)
- ✅ JWT authentication & role-based authorization > rejects an expired token (401)
- ✅ JWT authentication & role-based authorization > accepts a valid token
- ✅ JWT authentication & role-based authorization > forbids a normal USER from admin endpoints (403) but allows ADMIN

</details>

<details><summary><code>bookings.test.ts</code> — 38 tests</summary>

- ✅ POST /api/events/:id/book — success path > books tickets, decreases seats and stores a complete booking record
- ✅ POST /api/events/:id/book — success path > allows booking exactly all remaining seats (sold out afterwards)
- ✅ POST /api/events/:id/book — success path > keeps the price at time of booking even if the ticket price changes later
- ✅ POST /api/events/:id/book — success path > requires authentication (401)
- ✅ POST /api/events/:id/book — success path > returns 404 for an unknown event
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects zero ticket count with 400
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects negative ticket count with 400
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects fractional ticket count with 400
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects string ticket count with 400
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects null ticket count with 400
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects missing ticket count with 400
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects NaN-like string ticket count with 400
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects more tickets than available (409) and leaves seats untouched
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects booking a sold-out event (409 SOLD_OUT)
- ✅ POST /api/events/:id/book — rejected requests never change seats > rejects booking a past event (409 EVENT_STARTED) and leaves seats untouched
- ✅ Concurrent bookings (race conditions) > never oversells: 12 users race for the last 5 single tickets
- ✅ Concurrent bookings (race conditions) > only one of several multi-ticket requests wins when seats cannot cover them all
- ✅ POST /api/events/:id/add-seats > lets an admin add seats
- ✅ POST /api/events/:id/add-seats > forbids normal users (403) and anonymous callers (401)
- ✅ POST /api/events/:id/add-seats > rejects invalid seats value 0 (400)
- ✅ POST /api/events/:id/add-seats > rejects invalid seats value -5 (400)
- ✅ POST /api/events/:id/add-seats > rejects invalid seats value 2.5 (400)
- ✅ POST /api/events/:id/add-seats > rejects invalid seats value 10 (400)
- ✅ POST /api/events/:id/add-seats > rejects invalid seats value null (400)
- ✅ POST /api/events/:id/add-seats > returns 404 for an unknown event
- ✅ POST /api/events/:id/add-seats > makes a sold-out event bookable again
- ✅ GET /api/bookings/me > lists only my bookings (newest first) with event details
- ✅ GET /api/bookings/me > flags canCancel=false for cancelled bookings and started events
- ✅ POST /api/bookings/:id/cancel > cancels a booking, marks it CANCELLED and restores the seats
- ✅ POST /api/bookings/:id/cancel > forbids cancelling someone else's booking (403) without changing anything
- ✅ POST /api/bookings/:id/cancel > even an admin cannot cancel another user’s booking
- ✅ POST /api/bookings/:id/cancel > returns 404 for an unknown booking and 401 when unauthenticated
- ✅ POST /api/bookings/:id/cancel > rejects cancelling twice (409) and restores seats only once
- ✅ POST /api/bookings/:id/cancel > restores seats exactly once when the same cancellation is fired concurrently
- ✅ POST /api/bookings/:id/cancel > rejects cancellation once the event has started (409) and keeps the seats taken
- ✅ POST /api/bookings/:id/cancel > allows a cancelled seat to be re-booked by someone else
- ✅ Platform behaviour > returns a JSON 404 for unknown routes and a 400 for malformed JSON
- ✅ Platform behaviour > exposes a health endpoint

</details>

<details><summary><code>errorHandling.test.ts</code> — 8 tests</summary>

- ✅ centralized error handler > maps Prisma P2002 to HTTP 409
- ✅ centralized error handler > maps Prisma P2025 to HTTP 404
- ✅ centralized error handler > maps Prisma P2003 to HTTP 409
- ✅ centralized error handler > hides internals of unexpected errors behind a generic 500
- ✅ centralized error handler > maps oversized payloads to 413
- ✅ GET /api/auth/me > returns the current user without sensitive fields
- ✅ GET /api/auth/me > rejects a valid token whose account was deleted (401)
- ✅ GET /api/auth/me > applies a demotion immediately (role comes from the DB, not the token)

</details>

<details><summary><code>events.test.ts</code> — 34 tests</summary>

- ✅ POST /api/events (create) > creates an event with all required fields (admin)
- ✅ POST /api/events (create) > rejects an anonymous caller (401) and a normal user (403)
- ✅ POST /api/events (create) > rejects a duplicate event code with 409 and a clear message
- ✅ POST /api/events (create) > rejects missing name with 400
- ✅ POST /api/events (create) > rejects negative price with 400
- ✅ POST /api/events (create) > rejects non-numeric price with 400
- ✅ POST /api/events (create) > rejects fractional seats with 400
- ✅ POST /api/events (create) > rejects negative seats with 400
- ✅ POST /api/events (create) > rejects invalid date with 400
- ✅ POST /api/events (create) > rejects date in the past with 400
- ✅ POST /api/events (create) > rejects empty code with 400
- ✅ POST /api/events (create) > rejects price with 3 decimals with 400
- ✅ GET /api/events (list upcoming) > returns only upcoming events ordered by start date, and is public
- ✅ GET /api/events (list upcoming) > includes past events when includePast=true
- ✅ GET /api/events/:id > returns the event, or 404 when it does not exist
- ✅ GET /api/events/search > filters by name (case-insensitive, partial)
- ✅ GET /api/events/search > filters by venue
- ✅ GET /api/events/search > filters by category (case-insensitive)
- ✅ GET /api/events/search > filters by date range
- ✅ GET /api/events/search > filters by price range
- ✅ GET /api/events/search > supports a free-text q matching name or venue
- ✅ GET /api/events/search > combines filters with AND semantics
- ✅ GET /api/events/search > treats SQL-looking input as plain text (no injection)
- ✅ GET /api/events/search > rejects an inverted price range or date range with 400
- ✅ GET /api/events/search > rejects non-numeric prices with 400
- ✅ PUT /api/events/:id (update) > updates event details (admin)
- ✅ PUT /api/events/:id (update) > allows keeping the same code on the same event
- ✅ PUT /api/events/:id (update) > rejects changing the code to one used by another event (409)
- ✅ PUT /api/events/:id (update) > returns 404 for an unknown event and 403 for a normal user
- ✅ PUT /api/events/:id (update) > rejects invalid values and empty updates (400)
- ✅ PUT /api/events/:id (update) > cannot change seatsAvailable directly (must use add-seats)
- ✅ DELETE /api/events/:id > deletes an event (admin) with 204
- ✅ DELETE /api/events/:id > returns 404 for unknown id, 403 for normal user, 401 for anonymous
- ✅ DELETE /api/events/:id > refuses to delete an event that has bookings (409) to preserve booking history

</details>


**Frontend (Vitest + React Testing Library): 30 tests, all passing**

<details><summary><code>AdminAndRoutes.test.tsx</code> — 7 tests</summary>

- ✅ AdminDashboardPage > lists events (including seats) and deletes only after confirmation
- ✅ AdminDashboardPage > validates the add-event form before calling the API
- ✅ AdminDashboardPage > creates an event from a valid form
- ✅ AdminDashboardPage > adds seats to an event
- ✅ ProtectedRoute > sends anonymous visitors to login
- ✅ ProtectedRoute > sends normal users away from admin pages
- ✅ ProtectedRoute > lets admins in

</details>

<details><summary><code>EventDetailsPage.test.tsx</code> — 6 tests</summary>

- ✅ EventDetailsPage booking flow > lets a logged-in user pick a quantity, book and see the confirmation
- ✅ EventDetailsPage booking flow > prompts anonymous visitors to log in instead of booking
- ✅ EventDetailsPage booking flow > disables booking for sold-out events
- ✅ EventDetailsPage booking flow > disables booking for events that already started
- ✅ EventDetailsPage booking flow > never lets the quantity exceed the seats left
- ✅ EventDetailsPage booking flow > shows an error toast when the server rejects the booking

</details>

<details><summary><code>HomePage.test.tsx</code> — 5 tests</summary>

- ✅ HomePage > shows upcoming events with price and seats, disabling Book for sold-out ones
- ✅ HomePage > filters by category chip and passes it to the search API
- ✅ HomePage > debounces typing in the search box into a single API call
- ✅ HomePage > shows an empty state with a way to clear filters when nothing matches
- ✅ HomePage > shows an error message with retry when the API fails

</details>

<details><summary><code>LoginPage.test.tsx</code> — 3 tests</summary>

- ✅ LoginPage > shows validation errors and does not call the API for empty input
- ✅ LoginPage > logs in, stores the token and leaves the login page
- ✅ LoginPage > shows the server message when credentials are wrong

</details>

<details><summary><code>MyBookingsPage.test.tsx</code> — 5 tests</summary>

- ✅ MyBookingsPage > lists bookings with status, tickets and total, offering Cancel only where allowed
- ✅ MyBookingsPage > asks for confirmation before cancelling, then marks the booking cancelled
- ✅ MyBookingsPage > keeps the booking when the user backs out of the dialog
- ✅ MyBookingsPage > shows an empty state when there are no bookings
- ✅ MyBookingsPage > shows an error with a retry when loading fails

</details>

<details><summary><code>utils.test.ts</code> — 4 tests</summary>

- ✅ formatPrice > formats rupees and drops redundant .00
- ✅ form validation > validates passwords like the server does
- ✅ form validation > flags bad login and registration input
- ✅ form validation > accepts a valid event form and rejects invalid values

</details>

## Screenshots

Event photos load from `picsum.photos` when online; these captures show the built-in gradient fallback used when a photo cannot load.

### Browse and search
![Home page with hero and events](screenshots/01-home-desktop.png)
*Landing page: hero, search, category chips, date and price filters, event cards with price and seats left.*

![Category filter](screenshots/02-home-filtered-sports.png)
*Filtering by category.*

### Book and manage tickets
![Event details](screenshots/03-event-details.png)
*Event details with ticket quantity selector and live total.*

![Booking confirmation](screenshots/04-booking-confirmation.png)
*Booking confirmation.*

![My bookings](screenshots/05-my-bookings.png)
*My bookings: status, tickets, total price, booking date, cancel button.*

![Cancel confirmation dialog](screenshots/06-cancel-confirmation.png)
*Confirmation dialog before a destructive action.*

### Admin
![Admin dashboard](screenshots/07-admin-dashboard.png)
*Admin dashboard: inventory table with edit, delete and add-seats actions.*

![Admin form validation](screenshots/08-admin-form-validation.png)
*Event form with inline validation.*

### Mobile
<img src="screenshots/09-home-mobile.png" alt="Mobile layout" width="300"/>

*Responsive layout on a phone.*

## Design decisions

- **Browsing is public.** Listing and searching events needs no account; booking and "my bookings" do.
- **Role comes from the database on every request**, not from the token, so a demoted user loses access immediately.
- **Events with bookings cannot be deleted** (409) so booking history is preserved.
- **Seats change only through `add-seats`** (atomic increment); `PUT /events/:id` rejects a `seats` field.
- **Event codes are upper-cased** so `rock-1` and `ROCK-1` cannot coexist.
- **Registration never accepts a role**; admins come from the seed script.
- **Login does not reveal whether an email exists** (same error and a dummy bcrypt compare for unknown emails).

## Known limitations

- No payment integration — a booking is confirmed immediately.
- Cancellation does not trigger refunds or emails.
- No pagination on the events list (fine for demo data; add `skip`/`take` for large catalogues).
- No rate limiting on auth endpoints yet.
- Not deployed; runs locally via the steps above.

## Git workflow and AI co-authorship

Every commit where an AI tool helped ends with a co-author trailer for Claude:

```
Co-authored-by: Claude <noreply@anthropic.com>
```

The full AI chat history, exactly as exported, is in [`prompts/`](prompts/).

---

# My AI Usage

**AI tool used:** Claude (Anthropic). It was the only AI tool I used for this project.

## How I used Claude

| Area | What Claude did |
|---|---|
| **Architecture** | Proposed the layered structure (routes → controllers → services → repositories), the data model, and the atomic conditional-`UPDATE` approach to prevent overselling. |
| **Implementation** | Generated the first version of the backend (Express, Prisma schema and migration, Zod validators, JWT and role middleware, services, repositories, seed) and the React frontend (pages, components, contexts, Tailwind styling). |
| **Testing** | Wrote the backend tests before the implementation and ran them red, then green. Added a mutation check (a deliberately unsafe booking implementation) to confirm the concurrency tests catch overselling. The frontend tests were written after the UI. |
| **Debugging** | Helped diagnose problems I hit while running the project locally (see below). |
| **Documentation** | Drafted the README, test report and screenshots using real command output. |

## What I did myself

- Installed and configured Docker Desktop and PostgreSQL, and ran the project end to end on my own machine.
- Found that port 5432 was already taken by another project's database, and moved this project's PostgreSQL to port 5433 (`docker-compose.yml` and `.env`).
- Created my own `backend/.env` (database URLs and `JWT_SECRET`), then ran `prisma generate`, `prisma migrate deploy` and the seed script.
- Fixed a port conflict on 4000 by stopping an old backend process, then ran backend and frontend together.
- Ran the full test suites locally: 98 backend and 30 frontend tests pass.
- Logged in as the seeded admin and user to check the app works.
- Created the GitHub repository, reviewed what gets committed (no `.env`, no `node_modules`), and pushed the code.
- Reviewed this README and corrected it to match my setup.

## Reflection

Claude made the boilerplate and test writing much faster, and the test-first approach made the booking rules precise before the code existed. It did not remove the need to understand the system: most of my time went into environment problems (a database port clash, a missing `.env`, Prisma client generation) that I had to debug by reading real error messages. The key idea I took away is that overselling has to be prevented in the database (one atomic `UPDATE` inside a transaction), not only in application code, and that tests against a real PostgreSQL are what prove it.

Commits where AI helped include a `Co-authored-by` trailer for Claude. My chat history is in [`prompts/`](prompts/).
