# Suggested commit plan

**Nothing has been committed for you.** No Git repository exists in this folder and nothing was
published. You asked me not to create or publish a repository without permission, so these are
suggestions for commits *you* make, in a **new, fresh repository** (the assessment rejects reused repos,
and your first commit must be dated after you received the assessment).

## Be honest about the history

The assessment looks for a Red-Green-Refactor pattern. In this project the backend tests really were
written first and run red before the implementation, so the order below matches what happened. But the
whole project was generated in one session, so the commits are a *grouping of finished work*, not a
record of many small cycles. Say so in the commit bodies (templates below do), and write them in your own
words after you have read the code. If you want a truly incremental history, make further changes
yourself in small test-first steps and commit each one.

Note: `routes/index.ts` and `app.ts` import every route, so per-feature implementation commits would not
compile on their own. Hence one "tests (red)" commit followed by one "implementation (green)" commit.

## Co-author trailer (format required by the assessment)

Two empty lines after the message body, then the trailer:

```
Co-authored-by: Claude <AI@users.noreply.github.com>
```

Use it on every commit where AI helped (here: all of them).

## Steps

```bash
cd event-ticket-booking
git init                      # only when YOU decide to
git config user.name "Your Name" && git config user.email "you@example.com"
```

Using `git commit -F` with a message file, or an editor, avoids shell-quoting problems. Example message layout:

```
feat: add database schema and migration

Prisma schema for User, Event and Booking, plus the migration SQL with CHECK
constraints (seats >= 0, tickets >= 1). Generated with an AI assistant, then reviewed by me.



Co-authored-by: Claude <AI@users.noreply.github.com>
```

| # | Commit message | Files to stage |
|---|---|---|
| 1 | `chore: initial project setup` | `.gitignore docker-compose.yml docker/ backend/package.json backend/package-lock.json backend/tsconfig*.json backend/.prettierrc backend/eslint.config.mjs backend/.env.example` |
| 2 | `feat(db): add Prisma schema and initial migration` | `backend/prisma/schema.prisma backend/prisma/migrations/` |
| 3 | `test: add backend test suite for auth, events, bookings (red)` | `backend/vitest.config.ts backend/src/tests/` (except `errorHandling.test.ts`) — these fail until step 4 |
| 4 | `feat: implement auth, event and booking APIs with atomic seat reservation (green)` | `backend/src/` (everything except `tests/`) |
| 5 | `feat(db): add idempotent seed script` | `backend/prisma/seed.ts` |
| 6 | `test: cover centralized error handling and /auth/me` + `refactor` if you tidy anything | `backend/src/tests/errorHandling.test.ts` |
| 7 | `feat(frontend): scaffold React app with auth, events, details and my bookings` | `frontend/` except the admin files below and `frontend/src/tests/` |
| 8 | `feat(frontend): add admin dashboard (add, edit, delete events, add seats)` | `frontend/src/pages/AdminDashboardPage.tsx frontend/src/components/EventFormModal.tsx frontend/src/components/AddSeatsModal.tsx` (and the `/admin` route in `App.tsx` if you split it) |
| 9 | `test(frontend): add React Testing Library flows` | `frontend/src/tests/` |
| 10 | `docs: add README, test report, screenshots and AI usage` | `README.md TEST_REPORT.md COMMIT_PLAN.md screenshots/ prompts/` |

Tip: steps 7 and 8 share files (`App.tsx`). If splitting is fiddly, merge them into one commit.

After committing, check `git status` is clean and `git log --stat` shows no `.env` files or `node_modules`.

## Submitting (from the assessment)

* Public repo link, **or** a bundle: `git bundle create <your-full-name>.bundle --all`, then `git bundle verify <your-full-name>.bundle`, and upload it.
* Put your **real, unedited** AI chat export(s) in `prompts/` first (see `prompts/README.md`).
