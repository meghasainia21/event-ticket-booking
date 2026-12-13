# Test report

Everything below was produced by actually running the commands in the sandbox where this project
was built (Node 22, PostgreSQL 16.15, Chrome for the screenshots). Re-run them yourself to confirm.

## Backend — Vitest + Supertest against a real PostgreSQL 16 database

Command: `cd backend && npm test`

| Suite | Tests | Result |
|---|---|---|
| `auth.test.ts` (register, login, JWT, roles) | 18 | passed |
| `events.test.ts` (create, duplicate code, list, search, update, delete) | 34 | passed |
| `bookings.test.ts` (book, rules, concurrency, add-seats, my bookings, cancel) | 38 | passed |
| `errorHandling.test.ts` (error mapping, `/auth/me`, role changes) | 8 | passed |
| **Total** | **98** | **98 passed, 0 failed** |

Coverage (`npm run test:coverage`): statements 97.96 %, branches 93.93 %, functions 98.57 %, lines 97.96 %.

### Concurrency tests (the overselling requirement)
* 12 users race for the last 5 tickets → exactly 5 succeed, 7 are rejected, seats end at 0.
* 6 users each request 2 of the last 3 seats → exactly 1 succeeds, 1 seat remains.
* The same booking cancelled 6 times concurrently → 1 success, 5 rejected, seats restored once.

**Mutation check:** I temporarily replaced the atomic `UPDATE ... WHERE seatsAvailable >= n` with a naive
read-then-write version. Both booking-race tests failed (12 and 6 bookings succeeded instead of 5 and 1).
The real implementation was then restored and all 98 tests passed again. So these tests do detect overselling.

## Frontend — Vitest + React Testing Library (jsdom)

Command: `cd frontend && npm test`

| Suite | Tests |
|---|---|
| `HomePage.test.tsx` (events, category filter, debounced search, empty/error states) | 5 |
| `LoginPage.test.tsx` (validation, login, wrong credentials) | 3 |
| `EventDetailsPage.test.tsx` (quantity, total, book, sold-out, started, errors) | 6 |
| `MyBookingsPage.test.tsx` (list, confirm-then-cancel, back out, empty, retry) | 5 |
| `AdminAndRoutes.test.tsx` (admin table, delete confirm, create, validation, add seats, route guards) | 7 |
| `utils.test.ts` (price format, form validation) | 4 |
| **Total** | **30 passed, 0 failed** |

## Other checks
* Backend: `tsc --noEmit` clean, ESLint clean, production compile (`tsc -p tsconfig.build.json`) succeeds, and the compiled server answered `/api/health`, login and event search against the seeded database.
* Frontend: `tsc --noEmit` clean, ESLint clean, `npm run build` succeeds.
* Seed script run twice against a database: idempotent (12 events, 2 users).
* A scripted API journey through the Vite proxy: register → book → over-book rejected (`INSUFFICIENT_SEATS`) → user blocked from admin action (`FORBIDDEN`) → admin adds seats → cancel → second cancel rejected (`ALREADY_CANCELLED`) → seats restored.
* A headless Chrome run (Playwright) drove the real UI through login, search, booking, cancellation and admin pages with no uncaught page errors; the screenshots in `screenshots/` come from it.

## What was NOT verified here (honest limitations)
* `prisma migrate dev/deploy` could not run in the build sandbox (Prisma's engine download host was blocked). The migration in `backend/prisma/migrations/` is hand-written SQL that matches `schema.prisma`; the test setup and the dev database applied exactly that SQL successfully. Run `npx prisma migrate deploy` on your machine; if Prisma reports drift, run `npx prisma migrate dev` and tell me.
* Docker Compose was not started (no Docker daemon in the sandbox). The compose file is standard, but I tested against a locally started PostgreSQL 16 instead.
* Frontend tests were written **after** the UI (not test-first); only the backend followed Red-Green (see README).
* The sandbox blocked Google Fonts and the `picsum.photos` sample images, so the screenshots show fallback fonts and gradient image placeholders. On your machine the real fonts and photos load.
