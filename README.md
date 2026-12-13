# Stubbed — Event Ticket Booking System

A full-stack event ticketing platform built for the Incubyte "TDD Kata: Event Ticket Booking System".
Users browse and book events; admins manage events and inventory. The core guarantee is that
**tickets can never be oversold**, even when many people book the last seats at the same moment.

![Home page](screenshots/01-home-desktop.png)

## Features

* Register / log in with JWT sessions; roles `USER` and `ADMIN`.
* Browse upcoming events; search by name, venue, category, date range and price range.
* Book 1+ tickets with a live total; booking buttons are disabled for sold-out or started events.
* "My bookings" with status, tickets, total and date; cancel (with confirmation) before the event starts.
* Admin dashboard: add, edit and delete events, add seats, see inventory.
* Loading, empty and error states, toast notifications, responsive layout (mobile → desktop).

## Technology stack

| Layer | Tools |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS 3, React Router 6, Axios, Lucide icons |
| Backend | Node.js 22, TypeScript, Express 4, Zod, JWT (`jsonwebtoken`), bcrypt, Helmet, CORS |
| Database | PostgreSQL 16, Prisma ORM (with the `pg` driver adapter) |
| Tests | Vitest, Supertest (real PostgreSQL), React Testing Library |
| Tooling | ESLint, Prettier, Docker Compose |

## Architecture

```
event-ticket-booking/
├── backend/src/
│   ├── routes/        URL → middleware → controller wiring only
│   ├── controllers/   thin: read request, call a service, shape the response
│   ├── services/      ALL business rules (authService, eventService, bookingService)
│   ├── repositories/  ALL database access (Prisma + the atomic seat SQL)
│   ├── validators/    Zod schemas for bodies and query strings
│   ├── middleware/    authenticate (JWT), authorize (roles), validate, errorHandler
│   ├── utils/         AppError classes, JWT helpers, serializers, asyncHandler
│   ├── config/        env validation (fails fast), Prisma client
│   └── tests/         Supertest integration tests
├── backend/prisma/    schema.prisma, migrations/, seed.ts
└── frontend/src/      pages, components, layouts, context (auth, toasts), services (API), hooks, utils
```

Request flow: `route → authenticate → authorize → validate (Zod) → controller → service → repository → PostgreSQL`.
Every failure becomes `{ "error": { "code", "message", "details?" } }` through one error handler,
so the frontend always receives the same shape. Controllers contain no business logic; services never
touch HTTP; repositories are the only place that knows about Prisma.

### How overselling is prevented (business rule 12)

Booking runs in **one database transaction** (`bookingService.book`):

1. `eventRepository.reserveSeats` executes a single conditional statement:
   `UPDATE "Event" SET "seatsAvailable" = "seatsAvailable" - $n WHERE id = $id AND "seatsAvailable" >= $n AND "startsAt" > now() RETURNING "ticketPrice"`.
   PostgreSQL row-locks the event, so concurrent requests queue; each one re-checks the *committed* seat count. Two requests can never both take the last seat.
2. The price used for the total is the `RETURNING` value from that same statement — the exact price in force at booking time.
3. The booking row is inserted in the same transaction. If anything fails, everything rolls back.
4. If the UPDATE matches no row, nothing changed; the service then works out *why* (not found / started / sold out / not enough seats) for a precise error.

Cancellation uses the same idea: `UPDATE "Booking" SET status='CANCELLED' WHERE id=$id AND status='CONFIRMED'`
— only one of several concurrent cancels sees a row change, so seats are restored exactly once.
As defence in depth, the database also has `CHECK ("seatsAvailable" >= 0)`.

### Design decisions you should be able to explain
* **`GET /api/events` and `/search` are public** (browsing needs no account). The brief's "Protected" heading is ambiguous; to require login, add `authenticate` to those two routes in `eventRoutes.ts`.
* **Role is read from the database on every request**, not trusted from the token, so a demoted or deleted user loses access immediately.
* **Events with bookings cannot be deleted** (409) to preserve booking history (FK is `RESTRICT`).
* **`PUT` cannot change seats**; inventory changes only via `add-seats`, which uses an atomic increment.
* **Event codes are upper-cased** on write so `rock-1` and `ROCK-1` cannot coexist.
* **Registration never accepts a role**; admins are created by the seed script.
* **Login is timing-safe against user enumeration** (dummy bcrypt compare for unknown emails, identical error).
* **Money** is `DECIMAL(10,2)` in PostgreSQL (never floats) and sent to the client as numbers.

## Database schema

| Table | Key columns |
|---|---|
| `User` | `id` (uuid), `name`, `email` (unique), `passwordHash` (bcrypt), `role` (`USER`/`ADMIN`), `createdAt` |
| `Event` | `id` (uuid), `code` (unique), `name`, `description`, `venue`, `category`, `imageUrl`, `startsAt`, `ticketPrice` DECIMAL(10,2), `seatsAvailable` (CHECK ≥ 0), timestamps; indexes on `startsAt`, `category` |
| `Booking` | `id` (uuid), `userId` → User, `eventId` → Event, `tickets` (CHECK ≥ 1), `totalPrice` DECIMAL(12,2), `status` (`CONFIRMED`/`CANCELLED`), `bookedAt`, `cancelledAt`; indexes on `userId`, `eventId` |

## API documentation

Base URL `http://localhost:4000/api`. Authenticated routes need `Authorization: Bearer <token>`.
Success: `{ "data": ... }`. Error: `{ "error": { "code": "...", "message": "..." } }`.

| Method & path | Access | Body / query | Success | Notable errors |
|---|---|---|---|---|
| `POST /auth/register` | public | `{name, email, password}` (password ≥ 8 chars, letter + digit) | 201 `{token, user}` | 400 `VALIDATION_ERROR`, 409 `EMAIL_TAKEN` |
| `POST /auth/login` | public | `{email, password}` | 200 `{token, user}` | 401 `INVALID_CREDENTIALS` |
| `GET /auth/me` | user | – | 200 user | 401 |
| `GET /events` | public | `?includePast=true` (optional) | 200 upcoming events by date | – |
| `GET /events/search` | public | `q`, `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`, `includePast` | 200 events | 400 for inverted ranges / non-numbers |
| `GET /events/:id` | public | – | 200 event | 404 `EVENT_NOT_FOUND` |
| `POST /events` | admin | `{code, name, description?, venue, category, imageUrl?, startsAt, ticketPrice, seatsAvailable}` | 201 event | 400, 401, 403, 409 `EVENT_CODE_TAKEN` |
| `PUT /events/:id` | admin | any of the above except seats | 200 event | 404, 409 `EVENT_CODE_TAKEN` |
| `DELETE /events/:id` | admin | – | 204 | 404, 409 `EVENT_HAS_BOOKINGS` |
| `POST /events/:id/book` | user | `{ "tickets": 2 }` | 201 booking | 400, 404, 409 `SOLD_OUT` / `INSUFFICIENT_SEATS` / `EVENT_STARTED` |
| `POST /events/:id/add-seats` | admin | `{ "seats": 50 }` | 200 event | 400, 403, 404 |
| `GET /bookings/me` | user | – | 200 bookings (newest first, with `event` and `canCancel`) | 401 |
| `POST /bookings/:id/cancel` | owner | – | 200 booking | 403 `NOT_BOOKING_OWNER`, 404, 409 `ALREADY_CANCELLED` / `EVENT_STARTED` |
| `GET /health` | public | – | 200 `{status:"ok"}` | – |

Example:
```bash
curl -X POST http://localhost:4000/api/events/<EVENT_ID>/book \
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" \
  -d '{"tickets": 2}'
```

## Prerequisites

* Node.js 20+ (built and tested on 22) and npm
* PostgreSQL 14+ — easiest with Docker Desktop (`docker compose`), or any local PostgreSQL
* Internet access on first `npm install` (Prisma downloads its tooling)

## Installation & setup

```bash
# 1. Start PostgreSQL (creates databases "ticketing" and "ticketing_test")
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env
#   open .env and set JWT_SECRET (required, ≥ 32 chars). Generate one with:
#   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm install
npx prisma migrate deploy      # apply the database migration
npm run seed                   # demo admin, demo user, 12 events
npm run dev                    # API on http://localhost:4000

# 3. Frontend (new terminal)
cd frontend
cp .env.example .env           # optional; leave VITE_API_URL empty in development
npm install
npm run dev                    # app on http://localhost:5173 (proxies /api to the backend)
```

Not using Docker? Create the two databases yourself and edit `DATABASE_URL` / `TEST_DATABASE_URL` in `backend/.env`.

### Environment variables (`backend/.env`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string for the app |
| `TEST_DATABASE_URL` | Separate database for tests. **Its `public` schema is dropped and rebuilt on every test run — never point it at data you care about.** |
| `JWT_SECRET` | **Required**, ≥ 32 characters; the server refuses to start without it |
| `JWT_EXPIRES_IN` | Token lifetime (default `1h`) |
| `BCRYPT_ROUNDS` | bcrypt cost (default 12) |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Credentials for the seeded admin. In production the seed **refuses to run** without them. |

Frontend: `VITE_API_URL` (only needed for a deployed build, e.g. `https://api.example.com/api`).

### Demo credentials (development only)

Created by `npm run seed` when `SEED_ADMIN_PASSWORD` is left empty and `NODE_ENV` is not `production`:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| User | `user@example.com` | `User@12345` |

These are demo values for local use only. Set your own `SEED_ADMIN_*` values for anything shared or deployed.
The seed is idempotent: re-running it never resets seats already consumed by bookings.

## Running the tests

```bash
cd backend  && npm test                  # 98 integration tests (needs PostgreSQL running)
cd backend  && npm run test:coverage     # with coverage
cd frontend && npm test                  # 30 component/flow tests
```
Other useful scripts: `npm run lint`, `npm run typecheck`, `npm run build` in each package, `npm run format`.

## Test report

Summary of the last real run (full details, coverage and limitations in [TEST_REPORT.md](TEST_REPORT.md)):

| Package | Result |
|---|---|
| Backend (Vitest + Supertest, PostgreSQL 16) | **98 / 98 passed**, coverage 97.96 % statements / 93.93 % branches |
| Frontend (Vitest + React Testing Library) | **30 / 30 passed** |
| Type-check, ESLint, production builds | clean |

Business-rule coverage includes: duplicate event codes (create and update), invalid ticket counts
(0, negative, fractional, string, null, missing), over-booking, sold-out, past events, price-at-booking-time,
cancellation by owner / non-owner / admin, double cancellation, seat restoration, and three concurrency scenarios.

## Screenshots

Captured from the running app with headless Chrome (see limitation note in TEST_REPORT.md: Google Fonts and sample photos were blocked in the capture environment).

| | |
|---|---|
| ![Home](screenshots/01-home-desktop.png) Home | ![Filtered](screenshots/02-home-filtered-sports.png) Category filter |
| ![Details](screenshots/03-event-details.png) Event details | ![Confirmation](screenshots/04-booking-confirmation.png) Booking confirmation |
| ![Bookings](screenshots/05-my-bookings.png) My bookings | ![Cancel](screenshots/06-cancel-confirmation.png) Cancel confirmation |
| ![Admin](screenshots/07-admin-dashboard.png) Admin dashboard | ![Validation](screenshots/08-admin-form-validation.png) Admin form validation |
| ![Mobile](screenshots/09-home-mobile.png) Mobile | |

## Git workflow

See [COMMIT_PLAN.md](COMMIT_PLAN.md) for suggested commits with the AI co-author trailer.

---

# My AI Usage

> **Before you submit:** this section was drafted by the AI from what actually happened in the session that generated the
> project. Read it, correct anything that is not true for you, and add what *you* did. Be ready to explain it in the interview.

## Tools used

**Claude (Anthropic)** in Claude Code / the Claude app, as the only AI tool for generating this project.

## How Claude was used

| Area | What Claude did |
|---|---|
| **Architecture** | Chose the layered structure (routes → controllers → services → repositories), the data model, and the atomic conditional-`UPDATE` strategy for overselling. Decided public vs. protected routes, error format, and the decision list above. |
| **Implementation** | Wrote the whole backend (Express, Prisma schema + migration SQL, Zod validators, JWT/role middleware, services, repositories, seed) and the whole frontend (pages, components, contexts, API layer, Tailwind theme and the "ticket stub" visual design). |
| **Testing** | Wrote the 98 backend tests **before** the implementation and ran them first to confirm they failed (red: the app module did not exist), then implemented until they passed (green). Added error-handling tests afterwards to raise coverage. Ran a mutation check (naive read-then-write booking) to prove the concurrency tests catch overselling. Wrote the 30 frontend tests **after** the UI (not test-first). |
| **Debugging** | Worked around the sandbox blocking Prisma's engine download by using Prisma's Rust-free client with the `pg` driver adapter; fixed TypeScript/ESLint findings; fixed a blank-image bug found in screenshots (`EventImage` now always renders a gradient behind the photo); removed noisy router warnings. |
| **Documentation** | Wrote this README, the test report, and the commit plan, using the real command outputs. |

## What is AI-generated vs. what you change manually

* **AI-generated:** essentially all code, tests, configuration and documentation in this repository.
* **Manual work by you (fill this in honestly):** e.g. "I reviewed every file; I changed X; I ran the app locally and verified Y; I exported my chat history into `prompts/`." Anything you do not actually do should not be listed.
* **Not done by the AI and left to you:** creating the Git repository and commits, exporting the chat history to `prompts/`, deploying (optional), and re-running migrations/tests on your own machine.

## Reflection

Writing the tests first made the booking rules precise before any code existed, and the mutation check was the
most valuable moment: it showed the concurrency tests fail on a plausible-looking but unsafe implementation.
AI sped up boilerplate and test authoring a lot; the risks were plausible-looking code that is subtly wrong
(for example a read-modify-write on seats) and environment limits that mean some things (Docker, `prisma migrate`)
were not run in the build environment. Those need your own verification. *(Add your own reflection here.)*
