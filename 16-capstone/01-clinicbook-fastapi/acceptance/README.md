# ClinicBook — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written in Python.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything
BASE_URL=http://localhost:8000 npx tsx --test "16-capstone/01-clinicbook-fastapi/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8000 npx tsx --test 16-capstone/01-clinicbook-fastapi/acceptance/auth.test.ts
```

In PowerShell, set the variable first: `$env:BASE_URL = "http://localhost:8000"`.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1 | Health, errors, headers, request IDs, logging, configuration |
| [auth.test.ts](auth.test.ts) | M2 | Accounts, tokens, rotation, login limits |
| [access-control.test.ts](access-control.test.ts) | M3, M4, M5 | Every role against every endpoint. Add `--test-name-pattern "M3"` for one milestone |
| [schedules.test.ts](schedules.test.ts) | M4 | Opening hours, time zones, clock changes |
| [booking-concurrency.test.ts](booking-concurrency.test.ts) | M5 | 50 parallel bookings, overlaps, moving, cancelling |
| [idempotency.test.ts](idempotency.test.ts) | M6 | Replays, reused keys, parallel retries |
| [availability.test.ts](availability.test.ts) | M7 | Pagination, filters, speed |
| [reminders.test.ts](reminders.test.ts) | M8 | One reminder, at the right time. Takes one to two minutes |
| [hardening.test.ts](hardening.test.ts) | M9 | Metrics, CORS, headers, short load check |

[helpers.ts](helpers.ts) creates clinics, people and appointments through the API.

## Start your service like this

Use the values from the last column of the [variable table](../README.md#18-set-up). Three things matter most:

- The admin account exists before the tests start.
- `LOGIN_WINDOW_SECONDS=10`, so that the tests can wait for the lock to end.
- Two reminder workers are running, and mail goes to Mailpit.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin@clinicbook.test`, `admin-password-for-tests` | everything from M3 |
| `MAILPIT_URL` | `http://localhost:8025` | reminders |
| `CORS_ORIGIN` | `http://localhost:5173` | hardening. One of your `CORS_ORIGINS` |
| `METRICS_URL` | `BASE_URL/metrics` | hardening |
| `JWT_SIGNING_KEY` | not set | Expired and wrong-audience tokens. The same test key as your service, HS256 secret or PEM |
| `LOGS_CMD` | not set | Secrets in logs, for example `docker compose -f ../clinicbook/compose.yaml logs --since 1m api` |
| `APP_START_CMD` | not set | Configuration check, for example `uv run --project ../clinicbook uvicorn clinicbook.main:app` |
| `MAX_LOCK_WAIT_SECONDS` | `30` | auth. The longest time the tests wait for a login limit to end |
| `SEEDED` | not set | `true` when the seed data is loaded |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own clinic and people, so you can run the suite again and again against the same database. It leaves data behind, so do not run it against anything real.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
