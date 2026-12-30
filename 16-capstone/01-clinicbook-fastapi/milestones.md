# ClinicBook — Build It Step by Step

> Nine milestones from an empty folder to a service you could run. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--foundation-and-contracts) | Foundation and contracts | ●○○○ | 1–2 days |
| [M2](#m2--accounts-access-tokens-and-refresh-rotation) | Accounts, access tokens, refresh rotation | ●●○○ | 2 days |
| [M3](#m3--roles-and-access-control) | Roles and access control | ●●○○ | 1 day |
| [M4](#m4--schedules-and-time-zones) | Schedules and time zones | ●●●○ | 1–2 days |
| [M5](#m5--booking-under-concurrency) | Booking under concurrency | ●●●○ | 2 days |
| [M6](#m6--idempotent-booking) | Idempotent booking | ●●●○ | 1 day |
| [M7](#m7--lists-and-search-at-scale) | Lists and search at scale | ●●●○ | 1–2 days |
| [M8](#m8--reminders-and-background-work) | Reminders and background work | ●●●● | 2 days |
| [M9](#m9--hardening-and-operations) | Hardening and operations | ●●●● | 2–3 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, use Conventional Commits, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8000 npx tsx --test 16-capstone/01-clinicbook-fastapi/acceptance/<file>
```

### A folder layout that works

```text
clinicbook/
├── src/clinicbook/
│   ├── main.py            # creates the app: middleware, error handlers, routers
│   ├── worker.py          # second entry point: the reminder worker
│   ├── config.py          # one settings object, the only place that reads the environment
│   ├── db.py              # engine, session dependency
│   ├── errors.py          # problem details
│   ├── auth/              # each feature: router.py, schemas.py, service.py, models.py
│   ├── clinics/
│   ├── schedules/         # slots.py: pure functions, no database
│   ├── appointments/
│   └── reminders/
├── migrations/            # Alembic
├── tests/
├── docs/adr/  docs/explain/  docs/perf/
├── compose.yaml  Dockerfile  pyproject.toml  uv.lock  openapi.yaml
```

**Rule of thumb:** routers translate HTTP, services decide, and only services touch the database. The slot calculation is pure, so you can test it without anything running.

---

## M1 — Foundation and contracts

**Objective:** a service without features that already starts, fails, logs and deploys properly.

**Topics:** [REST](../../03-api-development/01-rest/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [Configuration](../../14-production-engineering/01-configuration/), [Structured logging](../../12-monitoring/02-structured-logging/), [Migrations](../../04-databases/09-migrations/), [Docker Compose](../../11-devops/03-docker-compose/), [Linting](../../15-development-workflow/06-linting-and-static-analysis/), [Git hooks](../../15-development-workflow/07-git-hooks-and-automation/), [Dependencies](../../15-development-workflow/08-dependencies-and-versioning/)

### Steps

1. **Create the project.** `uv init --package clinicbook`, then `uv add fastapi uvicorn pydantic-settings "sqlalchemy[asyncio]" asyncpg alembic structlog redis`, and `uv add --dev pytest pytest-asyncio httpx ruff mypy testcontainers`. Commit `uv.lock`.
2. **Turn on the checks now.** Ruff and `mypy --strict` in `pyproject.toml`, and a pre-commit hook with Ruff and gitleaks. This costs ten minutes today and a week later on.
3. **Write `config.py`.** One `BaseSettings` class with the variables from the [README](README.md#18-set-up), with types and ranges. Create it once at startup. A wrong value ends the process and names *every* problem, without printing secrets.
4. **Write `compose.yaml`** with PostgreSQL, Redis and Mailpit, each with a healthcheck. Your app waits with `depends_on: condition: service_healthy`.
5. **Connect the database.** One async engine per process, and a session dependency per request. Set pool size, acquire timeout and statement timeout on purpose. Write the calculation into an ADR: 2 API processes × 10 + 2 workers × 5 = 30 connections.
6. **Set up Alembic** with the async template (`alembic init -t async migrations`). Run migrations as a separate Compose service that ends before the API starts, never inside the app.
7. **Add the middleware,** in this order: request ID, access log, body limit (64 KB), then the baseline security headers.
8. **Write the error handlers.** One function builds problem details. Use it for your own errors, for validation errors, for 404 and 405, and for everything unexpected. FastAPI's default error format must not appear anywhere.
9. **Add `/healthz`, `/readyz` and `/version`.** Only `/readyz` looks at PostgreSQL and Redis.
10. **Add registration** (`POST /auth/register`) as your first real endpoint. It gives the error handling something to do. Refuse unknown fields with `extra="forbid"`.
11. **Build the CI:** Ruff, mypy, pytest, `pip-audit`, image build, OpenAPI lint. Compare the spec that FastAPI generates with `openapi.yaml`.

**Expected behaviour:** three wrong fields give one `422` with three entries in `errors`. Broken JSON gives `400`. A missing `DATABASE_URL` stops the process within 2 s.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone
- [ ] Every error has the same shape and carries the request ID
- [ ] Each request writes one JSON log line, without passwords
- [ ] `alembic upgrade head`, `downgrade base` and `upgrade head` again run in CI
- [ ] `foundation.test.ts` passes

---

## M2 — Accounts, access tokens and refresh rotation

**Objective:** people can sign in, and a stolen refresh token does not help for long.

**Topics:** [Password hashing](../../02-authentication-authorization/02-password-hashing/), [Sessions vs tokens](../../02-authentication-authorization/03-sessions-vs-tokens/), [JWT](../../02-authentication-authorization/04-jwt/), [Refresh tokens](../../02-authentication-authorization/05-refresh-tokens/), [Cookies](../../01-http-fundamentals/10-cookies/), [Rate limiting](../../07-performance-scalability/08-rate-limiting/)

### Steps

1. **Finish `users`.** Email is unique regardless of case: a unique index on `lower(email)`. Let the index decide, and turn its error into `409 email_taken`. Do not ask first and insert later.
2. **Hash with Argon2id** (`uv add argon2-cffi`). Measure on your machine and choose parameters that take roughly 50–100 ms. Hashing blocks the event loop, so run it in a thread.
3. **Log in.** For an unknown email, verify against a fixed dummy hash, so that it takes as long as a wrong password.
4. **Issue access tokens** (`uv add pyjwt`): 5 min, with `iss`, `aud`, `sub`, `exp` and `sid` (the ID of this login). No name and no email inside.
5. **Write the dependency `current_user`.** Pass the allowed algorithm and the required claims to the library explicitly. Every protected route uses this one dependency.
6. **Add refresh tokens.** 32 random bytes, stored only as a SHA-256 hash, with a `family_id`. Send them as a cookie: `HttpOnly; Secure; SameSite=Strict; Path=/auth/refresh`.
7. **Rotate atomically.** Mark the token as used in one `UPDATE … WHERE used_at IS NULL RETURNING …`. One row back: issue the next token. No row, although the token exists: somebody has a copy, so revoke the family.
8. **Log out** by revoking the family named by `sid`.
9. **Limit logins** in Redis: 5 failures per account and 100 per IP address in one window. Count the attempt *before* you check the password. Otherwise 25 parallel guesses all pass.
10. **Create the first admin** with a command, for example `uv run python -m clinicbook.create_admin`. Never through the API.

**Expected behaviour:** of 20 parallel refreshes with one token, one succeeds. The other 19 look like theft, so afterwards the family is revoked.

**Done when**

- [ ] The database contains no password and no refresh token in readable form
- [ ] An old refresh token ends that login, but not the one on the other phone
- [ ] Unsigned, tampered, expired and foreign tokens give `401`
- [ ] ADR written: why short tokens plus refresh, and what happens to an access token after logout
- [ ] `auth.test.ts` passes

---

## M3 — Roles and access control

**Objective:** everybody can do their job, and nothing else.

**Topics:** [AuthN vs AuthZ](../../02-authentication-authorization/01-authn-vs-authz/), [Access control models](../../02-authentication-authorization/11-access-control-models/), [Broken access control](../../08-security/08-broken-access-control/)

### Steps

1. **Draw the matrix first.** One row per endpoint, one column per role, plus "same clinic" and "other clinic". Put it into `docs/`. You will turn it into tests in step 5.
2. **Add clinics and staff:** `POST /clinics`, `POST /clinics/{id}/staff`, and the public lists. Accept only real IANA time zones. A doctor's public entry has no email address.
3. **Check permissions, not roles.** Write one module with a function such as `can(user, "schedule:edit", doctor)`. Routes ask it through a dependency.
4. **Decide the order:** `401`, then `403`, then `422`. Somebody without permission must not learn what a valid body looks like. In FastAPI the body may be validated before your dependency runs, so look closely at this one.
5. **Test the matrix** with one parametrised test over all rows, the allowed and the refused ones.

**Expected behaviour:** a receptionist of clinic A has no power in clinic B, although the role is the same.

**Done when**

- [ ] The rules live in one module, and no route compares role names
- [ ] A new endpoint without an entry in the matrix breaks a test
- [ ] `access-control.test.ts` passes for this milestone: add `--test-name-pattern "M3"`

---

## M4 — Schedules and time zones

**Objective:** 09:00 means 09:00 on the clinic's wall, on every day of the year.

**Topics:** [Scheduling and cron](../../09-background-processing/06-scheduling-and-cron/) (time zones), [Relational modeling](../../04-databases/01-relational-modeling/), [Unit tests](../../13-testing/02-unit-tests/)

### Steps

1. **Store local times.** A window is a weekday and two clock times without a time zone. The zone belongs to the clinic. `24:00` is allowed as an end, so minutes since midnight are easier than a `time` column.
2. **Add `PUT` and `GET` for the schedule.** `PUT` replaces everything in one transaction. Refuse overlapping windows, and name the exact field: `weekly[1].start_time`.
3. **Write the slot calculation as a pure function:** schedule, time zone, first date, last date, booked times and "now" go in, a list of slots comes out. No database, and no call to the clock inside.
4. **Handle the clock changes** with one rule: convert the *start and end* of a window to UTC, then cut the time between them into slots. In spring, a window 01:00–04:00 in Berlin is 2 hours long, in autumn 4.
5. **Test it with a table:** a normal day, both change nights, Kolkata (+05:30), New York, and a window that does not divide evenly.
6. **Add `GET /doctors/{id}/slots`:** at most 31 days per request and 400 days ahead.

**Expected behaviour:** from the day before to the day of the spring change, the 09:00 slots are 23 hours apart, not 24.

**Done when**

- [ ] The slot function has tests that need no database and run in milliseconds
- [ ] The tests also pass with `TZ=America/New_York`
- [ ] `schedules.test.ts` passes, and `access-control.test.ts` with `--test-name-pattern "M4"`

---

## M5 — Booking under concurrency

**Objective:** one slot, one patient. This is the heart of the project.

**Topics:** [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Status codes](../../01-http-fundamentals/05-status-codes/), [Integration tests](../../13-testing/04-integration-tests/)

### Steps

1. **Write the naive version first:** ask whether the slot is free, then insert. Run 50 bookings in parallel against it and count the rows. Seeing it fail teaches more than reading about it.
2. **Let the database decide.** Look for a constraint that forbids two *overlapping* ranges for the same doctor, only for booked appointments. A unique index on the start time is not enough: a doctor who changes from 30 to 60 minute slots can have a booking at 09:30 and a new one at 09:00.
3. **Translate the error.** Catch the violation of exactly this constraint, by name, and answer `409 slot_taken`. Any other database error is a bug and must not look like a taken slot.
4. **Check the time** before you insert: it must be a slot of the current schedule, in the future, and at most 400 days ahead. Reuse the function from M4.
5. **Read and list appointments,** scoped by role inside the query. Do not load rows and throw them away afterwards.
6. **Cancel** by changing the status. The constraint then no longer counts the row, and the slot is free.
7. **Move** with one `UPDATE` of the times in one transaction. If the constraint refuses, the old slot is untouched. Never cancel and book again.
8. **Repeat the race in your own tests** with real parallel connections to a real PostgreSQL (Testcontainers).

**Expected behaviour:** 50 requests give one `201` and 49 `409`. Requests for *different* slots do not wait for each other.

**Done when**

- [ ] You can delete the check in Python and the race still has one winner
- [ ] ADR written: constraint, row lock or serializable, and why
- [ ] `booking-concurrency.test.ts` passes ten times in a row, and `access-control.test.ts` with `--test-name-pattern "M5"`

---

## M6 — Idempotent booking

**Objective:** a retry never books twice, and never tells Ada that her own slot is taken.

**Topics:** [Idempotency](../../01-http-fundamentals/16-idempotency/), [HTTP methods](../../01-http-fundamentals/03-http-methods/), [Transactions](../../04-databases/05-transactions-and-acid/)

### Steps

1. **Create `idempotency_keys`** with `(user_id, key)` as the primary key, a fingerprint of the request (method, path and body), and the stored response.
2. **Claim, work and store in one transaction.** `INSERT … ON CONFLICT DO NOTHING`, then book, then save status, body and `Location`, then commit. If booking fails, the rollback removes the claim as well, so the client may try again.
3. **Answer a known key:** the same fingerprint gives the stored response with `Idempotent-Replayed: true`. Another fingerprint gives `422 idempotency_key_reused`.
4. **Think about the parallel case.** With one transaction, a second request with the same key waits until the first one commits, and then replays it. The contract also allows `409 idempotency_request_in_progress`. Decide which one you build, and limit the waiting time.
5. **Use the same code for cancel and reschedule.** A dependency or a small helper is enough.
6. **Delete old keys** after 24 h with a small job.

**Expected behaviour:** 20 parallel requests with one key create one appointment, and nobody gets `slot_taken`.

**Done when**

- [ ] Killing the process between booking and commit leaves neither an appointment nor a key
- [ ] `idempotency.test.ts` passes

---

## M7 — Lists and search at scale

**Objective:** the same answers as before, now with 100,000 appointments.

**Topics:** [Pagination](../../03-api-development/03-pagination-and-filtering/), [Indexing](../../04-databases/03-indexing/), [Query plans](../../04-databases/04-query-plans/), [Test data](../../13-testing/08-test-data-and-isolation/)

### Steps

1. **Write a seed script** with a fixed random seed: 20 clinics, 200 doctors, 100,000+ appointments, realistic opening hours. Insert in bulk. It should finish in about a minute.
2. **Measure before you change anything.** Save `EXPLAIN (ANALYZE, BUFFERS)` for three queries into `docs/explain/`: booked times of one doctor for a week, my appointments, and the reception's day list.
3. **Add indexes, one per query,** and save the plans again. Equality columns come first, then the time. Check whether the index behind your constraint from M5 already does part of the work.
4. **Paginate with a cursor** over `(starts_at, id)`. Two doctors start at 09:00, so `starts_at` alone loses rows.
5. **Protect the cursor.** Put the filters and the sort order into it and sign it. A cursor that was changed, or used with other filters, gives `422 invalid_cursor`.
6. **Allow only known filters and sort fields.** Never build SQL from a parameter's name.
7. **Load-test** the slot search with k6 and write the result into `docs/perf/`.

**Expected behaviour:** page 500 is as fast as page 1, and appointments that arrive while you page do not shift anything.

**Done when**

- [ ] Every index has a named query and a before and after plan
- [ ] Slot search p95 is under 50 ms at 50 req/s
- [ ] `availability.test.ts` passes with `SEEDED=true`

---

## M8 — Reminders and background work

**Objective:** every patient gets each reminder once, although processes die.

**Topics:** [Background jobs](../../09-background-processing/01-background-jobs/), [Database job queue](../../09-background-processing/02-database-job-queue/), [Scheduling and cron](../../09-background-processing/06-scheduling-and-cron/)

### Steps

1. **Create `reminder_jobs`** and write both rows in the *same transaction* as the appointment. A reminder that is already late at booking is `skipped`.
2. **Keep them in step:** cancelling cancels pending jobs, moving replaces them. Both happen in the transaction of the change.
3. **Write `worker.py`,** a second entry point in the same image. In a loop: claim one due job with `FOR UPDATE SKIP LOCKED`, set a lease, commit. Only then send the mail. Never keep a transaction open while you talk to a mail server.
4. **Check again before sending.** The patient may have cancelled a second ago: is it still booked, and still at this time?
5. **Finish with a condition:** mark as sent only if the job still belongs to you. Use the number of attempts as a fencing token.
6. **Rescue lost jobs:** a job whose lease has run out goes back to pending. After 5 attempts it is dead, and a metric tells you.
7. **Write the mail** with the clinic's local date and time (F10), and a fixed `Message-ID` per job.
8. **Stop politely.** On SIGTERM, finish the current job, then exit.
9. **Use FastAPI's `BackgroundTasks` once, for something you can lose,** such as updating `last_login_at`. Write an ADR about why reminders do not go there.
10. **Run two workers** in Compose.

**Expected behaviour:** kill a worker at any point, and the reminder still arrives. Be honest about the limit: a crash after sending but before marking sends the mail twice. No design removes this window completely. It only gets smaller.

**Done when**

- [ ] You killed a worker with `docker kill` while jobs were due, and nothing was lost
- [ ] Reminders arrive within 60 s of their due time
- [ ] `reminders.test.ts` passes with two workers. It takes one to two minutes

---

## M9 — Hardening and operations

**Objective:** you would let somebody else run this at night.

**Topics:** [Measuring performance](../../07-performance-scalability/01-measuring-performance/), [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [Observability](../../12-monitoring/01-observability-basics/), [Security headers](../../08-security/04-csp-and-security-headers/), [CORS](../../08-security/05-cors/), [Containers](../../11-devops/01-containers/), [Docker images](../../11-devops/02-docker-images/)

### Steps

1. **Export metrics:** `http_requests_total` with the labels `method`, `route` and `status` (`2xx`, `4xx`, …), `http_request_duration_seconds` as a histogram, `appointments_booked_total`, `booking_conflicts_total`, `reminders_sent_total`, the age of the oldest due reminder, and the waiting time for a database connection. `route` is the template `/appointments/{appointment_id}`, never the real path.
2. **Build one Grafana dashboard** from a JSON file in the repository: requests, errors, latency, bookings and conflicts, reminder delay.
3. **Set CORS** from the configuration, with exact origins, credentials and `Vary: Origin`.
4. **Shut down gracefully:** `/readyz` turns `503`, running requests finish, then the pool closes. Test it with `docker stop` under load.
5. **Shrink the image:** multi-stage, non-root user, read-only file system, under 200 MB.
6. **Scan it** with Trivy in CI.
7. **Load-test booking** with k6: 100 req/s for 5 minutes, p95 under 200 ms. Find the first bottleneck and write it down, even if you reach the target.
8. **Write the threat model** (one page) and a **runbook**: "bookings are slow", "reminders are late", "many 401". For each: how you notice it, where you look, what you do. Follow one slow request from the metric to its log lines.

**Expected behaviour:** a deploy during the load test loses no request.

**Done when**

- [ ] The numbers and the machine are in `docs/perf/`
- [ ] Somebody else can start and check the service with only your README
- [ ] `hardening.test.ts` and the whole acceptance suite pass
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
