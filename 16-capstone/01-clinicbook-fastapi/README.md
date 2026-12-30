# Project 01 — ClinicBook

> Fifty patients want the same appointment at 09:00. Exactly one gets it, and the other 49 are told so at once.

**Stack:** FastAPI, PostgreSQL, Redis · **Level:** Intermediate · **Milestones:** 9

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished service |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

ClinicBook is the backend of an appointment system for doctors' clinics. Patients find a free time and book it. Reception books for people who call. Doctors set their opening hours. The day before, the patient gets a reminder by email.

It sounds like CRUD, and four things make it hard: many people want the same slot, clients retry when the network fails, clinics live in time zones, and reminders must go out once although two workers are running.

## 2. A day at the clinic

It is Monday, 08:00 in Berlin. Dr. Weber opens her calendar for next week, and a popular time is free.

- Fifty people tap "Book" for Tuesday 09:00 within the same second.
- Ada's train enters a tunnel just after she taps. Her app retries. She must not end up with two appointments, or be told that her own slot is taken.
- Ben phones reception to move his appointment. If the new time has just gone, he must keep the old one.
- On Sunday the clocks change. Tuesday 09:00 is still 09:00 on the wall of the clinic.
- On Monday at 09:00, Ada gets one reminder. Not two, and not none.

## 3. Who uses it

| User | Can |
|------|-----|
| Patient | Register, search free slots, book, move and cancel their own appointments |
| Doctor | Set their own opening hours, see, move and cancel their appointments |
| Receptionist | Do all this for every doctor of their clinic, and book for a patient |
| Admin | Create clinics and staff, see everything |

## 4. Real-world analogy

**A cinema box office with one paper seating plan.** If two clerks look at the plan, both see seat 7 free, and both sell it, two people fight over it in the dark. Asking the clerks to be careful does not help. One plan with one pencil does: whoever writes first has the seat.

In ClinicBook, the database is the plan and a constraint is the pencil. Application code that checks first and writes later is two clerks looking at the same time.

## 5. Scope

- Accounts, login, short access tokens, rotating refresh tokens
- Four roles, with access limited to the own clinic
- Weekly opening hours, free slots, daylight-saving changes
- Booking, moving, cancelling, each safe to retry
- Lists with filters, sorting and cursor pagination
- Email reminders 24 h and 2 h before
- Metrics, logs, dashboard, container image, CI

## 6. Not in scope

A frontend, payments, medical records, video calls, holidays and sick days, waiting lists, SMS, password reset, and searching for patients by name. Leave them out, even if they are tempting. Finishing the hard parts is worth more.

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | Anybody can register as a patient. Only admins create clinics, doctors and receptionists |
| F2 | Login returns an access token (5 min) and sets a refresh token cookie (30 days). Each refresh token works once. Using an old one ends that login |
| F3 | A doctor has weekly windows such as Monday 09:00–12:00, and a slot length. Times mean the clock on the clinic's wall |
| F4 | Free slots are calculated from the schedule. Slots that are taken, overlap an appointment, or have started are left out |
| F5 | Two booked appointments of one doctor never overlap, also after the slot length has changed |
| F6 | Moving is atomic: either the new slot, or the old one stays |
| F7 | Booking, moving and cancelling accept `Idempotency-Key` |
| F8 | An appointment that the caller may not see answers `404`, never `403` |
| F9 | Each appointment has two reminders. Cancelling stops them, moving plans them again. If a due time had already passed at booking, that reminder is `skipped` |
| F10 | The reminder's subject has the local date (`2027-03-30`) and time (`09:00`). Its text has the appointment ID and the clinic's name |
| F11 | After 5 failed logins for one account, or 100 from one IP address, within 15 min, logins get `429` until the window ends |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- The database, not the application, guarantees F5. It must hold with any number of API processes.
- A crash at any moment leaves no half-made appointment and loses no reminder.
- The server's own time zone changes nothing.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Same slot, 50 requests at once | 1 success, 49 conflicts | `booking-concurrency.test.ts` |
| Booking | p95 under 200 ms at 100 req/s | k6, 5 min |
| Free slots for 7 days | p95 under 50 ms at 50 req/s | k6, 5 min |
| Login | p95 under 500 ms at 10 req/s | k6. Password hashing is slow on purpose |
| Reminder | Sent within 60 s of its due time | `reminders.test.ts` and a metric |
| Seed data | 100,000+ appointments, 200 doctors, 20 clinics | Count query |
| Availability | 99.9% per month | Your dashboard, from the share of non-5xx answers |

## 10. Architecture

```mermaid
flowchart LR
  client([App or browser]) --> api[API<br/>2 processes]
  api --> pg[(PostgreSQL<br/>data and job queue)]
  api --> redis[(Redis<br/>login limits)]
  worker[Reminder worker<br/>2 processes] --> pg
  worker --> smtp[Mailpit<br/>SMTP]
  prom[Prometheus] --> api
  prom --> worker
  grafana[Grafana] --> prom
```

API and worker are the same image with two commands. Reminder jobs live in PostgreSQL, so that an appointment and its reminders are saved in one transaction.

## 11. Data model

```mermaid
erDiagram
  CLINICS ||--o{ USERS : employs
  CLINICS ||--o{ DOCTORS : has
  USERS ||--o| DOCTORS : "is a"
  DOCTORS ||--o{ SCHEDULE_WINDOWS : works
  DOCTORS ||--o{ APPOINTMENTS : treats
  USERS ||--o{ APPOINTMENTS : books
  APPOINTMENTS ||--o{ REMINDER_JOBS : plans
  USERS ||--o{ REFRESH_TOKENS : holds
  USERS ||--o{ IDEMPOTENCY_KEYS : sends
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `clinics` | `name`, `time_zone` (IANA name) | |
| `users` | `email`, `password_hash`, `role`, `clinic_id` | Email is unique regardless of case. Staff have a clinic, patients do not |
| `doctors` | `user_id`, `clinic_id`, `specialty`, `slot_minutes` | One row per user |
| `schedule_windows` | `doctor_id`, `weekday`, `start_minute`, `end_minute` | End after start |
| `appointments` | `doctor_id`, `patient_id`, `starts_at`, `ends_at`, `status` | **No overlap of booked appointments of one doctor** |
| `reminder_jobs` | `appointment_id`, `lead_seconds`, `due_at`, `state`, `attempts`, `lease_until` | One live job per appointment, lead and start time |
| `refresh_tokens` | `token_hash`, `family_id`, `used_at`, `expires_at` | Hash is unique. The token itself is never stored |
| `idempotency_keys` | `user_id`, `key`, `fingerprint`, `status`, `body`, `expires_at` | `(user_id, key)` is unique |

Store instants as `timestamptz`. Store opening hours as local clock times, because "09:00" is a different instant in summer and in winter.

## 12. Important sequences

### Booking with a retry

```mermaid
sequenceDiagram
  participant A as Ada's app
  participant API
  participant DB as PostgreSQL
  A->>API: POST /appointments (Idempotency-Key: k1)
  API->>DB: BEGIN, claim key k1
  API->>DB: INSERT appointment and 2 reminder jobs
  API->>DB: store response for k1, COMMIT
  API--xA: 201 is lost in the tunnel
  A->>API: the same request, the same key
  API->>DB: k1 is finished
  API-->>A: 201, same body, Idempotent-Replayed: true
```

### Sending a reminder

```mermaid
sequenceDiagram
  participant W as Worker
  participant DB as PostgreSQL
  participant M as Mail server
  W->>DB: claim one due job, skip locked rows, set a lease
  W->>DB: is the appointment still booked at this time?
  W->>M: send the mail
  W->>DB: mark as sent, only if the lease is still mine
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | see F1, F2 | Accounts and tokens |
| `GET /me` | signed in | Own account |
| `GET /clinics`, `GET /clinics/{id}`, `GET /doctors` | everybody | Directory |
| `POST /clinics`, `POST /clinics/{id}/staff` | admin | Set up clinics |
| `GET /doctors/{id}/schedule`, `GET /doctors/{id}/slots` | everybody | Opening hours, free slots |
| `PUT /doctors/{id}/schedule` | doctor, reception, admin | Replace opening hours |
| `GET /appointments`, `GET /appointments/{id}` | signed in, own scope | Read |
| `POST /appointments` | patient, reception, admin | Book |
| `POST /appointments/{id}/cancel`, `/reschedule` | whoever may see it | Change |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | operations | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| Reading other people's appointments | Scope every query by role, clinic and user. Answer `404`. Test every role against every endpoint |
| Stolen refresh token | Rotation, reuse detection, hash in the database, hardened cookie |
| Forged access token | Fixed algorithm, and check `iss`, `aud` and `exp` |
| Guessing passwords | Argon2id, and login limits per account and per IP address |
| Finding out who is a patient | Same answer and similar time for an unknown email and a wrong password. `409` on registration does reveal it: write this trade-off into your threat model |
| Making yourself admin | Unknown fields such as `role` are refused |
| Health data in logs | Never log `reason`, names, emails, passwords or tokens |

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, Mailpit, Prometheus and Grafana. Versions are in the [baseline](../BASELINE.md#1-versions). No cloud account is needed.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [Status codes](../../01-http-fundamentals/05-status-codes/), [Cookies](../../01-http-fundamentals/10-cookies/), [Idempotency](../../01-http-fundamentals/16-idempotency/) |
| 02 | [Password hashing](../../02-authentication-authorization/02-password-hashing/), [JWT](../../02-authentication-authorization/04-jwt/), [Refresh tokens](../../02-authentication-authorization/05-refresh-tokens/), [Access control models](../../02-authentication-authorization/11-access-control-models/) |
| 03 | [REST](../../03-api-development/01-rest/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [Pagination](../../03-api-development/03-pagination-and-filtering/), [OpenAPI](../../03-api-development/05-openapi/) |
| 04 | [Indexing](../../04-databases/03-indexing/), [Query plans](../../04-databases/04-query-plans/), [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Migrations](../../04-databases/09-migrations/) |
| 07, 08 | [Rate limiting](../../07-performance-scalability/08-rate-limiting/), [Broken access control](../../08-security/08-broken-access-control/), [CORS](../../08-security/05-cors/) |
| 09 | [Database job queue](../../09-background-processing/02-database-job-queue/), [Scheduling and cron](../../09-background-processing/06-scheduling-and-cron/) |
| 11–15 | [Docker Compose](../../11-devops/03-docker-compose/), [Structured logging](../../12-monitoring/02-structured-logging/), [Integration tests](../../13-testing/04-integration-tests/), [Configuration](../../14-production-engineering/01-configuration/), [Linting](../../15-development-workflow/06-linting-and-static-analysis/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Python 3.13 or newer, [uv](https://docs.astral.sh/uv/), Docker with Compose, Git
- Node 22.18 or newer, only to run the acceptance tests
- You have written a small FastAPI app before, and know `async`/`await` and basic SQL

## 18. Set up

1. Create an empty repository outside this course, for example `clinicbook/`.
2. Copy [openapi.yaml](openapi.yaml) into it. It is your contract.
3. Follow [milestone M1](milestones.md#m1--foundation-and-contracts). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL` | PostgreSQL | required, secret | Compose |
| `REDIS_URL` | Redis | required | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `JWT_SIGNING_KEY` | HS256 secret (32+ random bytes), or a private key as PEM | required, secret | any test key |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin, created by a command | required, secret | `admin@clinicbook.test`, `admin-password-for-tests` |
| `CORS_ORIGINS` | Allowed browser origins | your app | `http://localhost:5173` |
| `LOGIN_WINDOW_SECONDS` | Window of the login limits | `900` | `10` |
| `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` | Mail server | required | Mailpit |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including two workers
uv run pytest                     # your own tests
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8000 npx tsx --test "16-capstone/01-clinicbook-fastapi/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables and for running one milestone at a time.

## 20. When you are done

- Fifty parallel bookings give one appointment, and you can explain which line in your schema makes it so.
- You can kill the API or a worker at any moment without a lost or doubled booking.
- The clocks change, and nothing in your system notices.
- You have `EXPLAIN` output, load-test numbers and two or three ADRs that you can show in an interview.

---

← [Capstone overview](../README.md) · [Build it: milestones](milestones.md) →
