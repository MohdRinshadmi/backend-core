# Project 10 — ParkPulse

> Twenty thousand sensors say "empty" or "taken" once a minute. Then the network of a whole city comes back after an hour, and all of them want to tell you everything at once.

**Stack:** Go 1.27, Gin, PostgreSQL, pgx, sqlc, Prometheus, Grafana · **Level:** Intermediate · **Milestones:** 8

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract, with the rules for the status of a spot |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished service |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

ParkPulse knows which parking spots are free. A sensor in the ground sees whether a car stands on it. A small box in each garage, the gateway, collects what the sensors say and sends it to you. Drivers look for a garage nearby, and reserve a spot for the next 15 minutes.

Three things make it hard. The readings come in waves, and a wave must not push over the database or fill the memory. The table of readings grows by 29 million rows a day, so "delete what is old" is a design and not a query. And a free spot is a promise with an end: two drivers must never get the same one, and after 15 minutes it is free again, whether a job runs or not.

It is also your first service in Go in this course. Goroutines are cheap to start. This project is about *ending* them.

## 2. A day with ParkPulse

- 08:00. The garage at the station has 3 free spots. Fifty drivers press "reserve".
- A sensor sends "taken" at 08:01:10 and "empty" at 08:01:12. They arrive in the wrong order.
- The battery of a sensor dies. Its last word was "empty", and that was yesterday.
- Dana reserves a spot, and is stuck in traffic. After 15 minutes, somebody else gets it.
- A gateway was offline for an hour. Now it sends 60 minutes in ten seconds. Forty other gateways do the same.
- 300 boards at entrances wait for a new number. Somebody pulls the plug of 100 of them.
- Midnight in UTC. The first reading of a new day needs a place to go.
- You deploy at 17:30, in the middle of the evening traffic.

## 3. Who uses it

| User | Can |
|------|-----|
| Anybody | Search garages, see live numbers |
| Driver | Reserve one spot at a time, cancel |
| Gateway, a box in one garage | Send readings of this garage |
| Operator | Create garages and gateways, read the history |

## 4. Real-world analogy

**The cloakroom of a theatre.**

Before the show, 800 people bring coats in ten minutes. Nobody walks to the back room with a single coat. A helper collects an armful, or waits a few seconds, and then goes once (**batching**). There are four helpers, and not one for each guest (**worker pool**). The counter has space for 20 people. If it is full, somebody at the door says "please come back in a minute" (**backpressure**), and does not let 300 people squeeze in until the counter breaks.

The board above the counter shows the free hooks (**live occupancy**). Each evening has its own rail, and after a month the whole rail is pushed out of the house (**partitions**). Nobody picks the old coats one by one.

You get a ticket only when your coat hangs on a hook. Not when the helper takes it (**`200` means saved**).

## 5. Scope

- Garages, spots, gateways with keys, drivers with accounts
- Readings in batches, with a bounded queue and a pool of workers
- One partition for each day, made ahead, dropped after 30 days
- Live numbers in memory on each instance, with waiting for the next change
- Reservations with a hold that ends by itself
- Cancellation from the client down to PostgreSQL
- Metrics, dashboards, a capacity plan, an image under 30 MB

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Payments | Practised in [GymFlow](../06-gymflow-express/) and [SplitEasy](../03-spliteasy-fastapi/) |
| Barriers and number plates | A sensor sees a car, and not whose car. The [hints](hints.md#m5-reservations) say what this means |
| Reserving for tomorrow | That is a calendar, practised in [ClinicBook](../01-clinicbook-fastapi/) |
| Refresh tokens and roles | Practised in [ClinicBook](../01-clinicbook-fastapi/) |
| MQTT and firmware | The gateway speaks HTTP. MQTT would change the entrance, and nothing behind it |
| Redis or a message queue | Not needed for these numbers. Explain in an ADR at which number this changes |
| Kubernetes | Comes with [RideNow](../README.md), your second project in Go |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | `200` for a batch means that it is committed. After `429` and `503`, nothing of it is saved |
| F2 | A reading is known by spot and time. Sending it again changes nothing |
| F3 | A reading that can never be saved is rejected alone. The rest of its batch is saved |
| F4 | If more batches wait than allowed, the answer is `429` at once |
| F5 | Readings up to 7 days old are accepted. All are kept for 30 days |
| F6 | The newest reading by the clock of the sensor decides about a spot, in any order of arrival |
| F7 | A spot whose sensor is silent counts as `unknown`, and is never given to a driver |
| F8 | A client can wait for the next change of a garage, on any instance |
| F9 | A spot has one holder at most, and a driver holds one spot at most |
| F10 | A hold ends exactly at `expires_at`, also if all background jobs are dead |
| F11 | A car on the held spot ends the hold as `arrived` |
| F12 | If a client leaves, its query, its connection and its goroutine are free within a second |
| F13 | A deployment loses no confirmed reading, and breaks no request |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Two API instances behind HAProxy, both do the same. Three need no change in the code.
- An instance uses at most 256 MB of memory, also when gateways send five times more than it can save.
- PostgreSQL is the only truth. Everything in memory can be built again within 5 seconds.
- If PostgreSQL is slow or away, live numbers can still be read. They show their age in `as_of`.
- No request waits longer than `REQUEST_TIMEOUT_MS` for the database, except for `occupancy` with `after`, which does not use it.
- The image has no shell, no root, and under 30 MB.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Readings, in batches of 100 | 5,000 per second, p99 under 250 ms, no `429` | k6, 50 batches/s, 5 min |
| Transactions for this load | under 60 per second | `telemetry_flush_rows_count` |
| Overload: 25,000 readings per second | memory under 256 MB, only `200` and `429`, and the `200`s still under 1 s | k6, 1 min, `docker stats` |
| `GET /garages`, 500 req/s | p95 under 50 ms | k6 |
| `GET /garages/{garage_id}/usage` for 24 h, 200 spots | p95 under 500 ms | k6, 5 req/s |
| `POST /reservations`, 100 req/s | p95 under 100 ms | k6 |
| From a reading to the number on the other instance | p95 under 1 s | your own script |
| 2,000 clients that wait | under 100 MB more, no connection to PostgreSQL | `/metrics` |
| Restart until ready | under 5 s with 20,000 spots | the log |
| Seed data | 200 garages, 20,000 spots, 10 million readings in 10 days, 10,000 drivers | Count query |

**Where 5,000 comes from.** 20,000 spots, one sign of life per minute: 333 readings per second on a normal day. The target is 15 times more, because the bad day decides. Calculate in [M7](milestones.md#m7--numbers-for-three-in-the-morning) how long you need for the backlog of an hour.

## 10. Architecture

```mermaid
flowchart LR
  gw([Gateways]) -->|batches| lb[HAProxy]
  boards([Boards, apps]) --> lb
  lb --> api1[Instance 1]
  lb --> api2[Instance 2]
  subgraph one [Inside of one instance]
    h[Gin handler] -->|batch, and a channel for the answer| q[/Bounded queue/]
    q --> w[Pool of workers]
    w -->|result| h
    snap[Snapshot of all garages]
    jobs[Partitions, expiry]
  end
  api1 --- one
  w -->|one transaction for many batches| pg[(PostgreSQL<br/>partitions by day)]
  jobs --> pg
  pg -->|NOTIFY: garage 7 has changed| snap
  prom[Prometheus] --> api1 & api2
  prom --> graf[Grafana]
```

There is no separate worker process. Each instance takes readings, saves them, and watches the clock for holds. Jobs that must run once take a lock in PostgreSQL.

### Who knows what

| Part | Knows | Does not know |
|------|-------|---------------|
| PostgreSQL | Everything that was confirmed | Who is waiting |
| Queue | Batches that nobody has confirmed yet | It may be lost at any time, and that is fine |
| Snapshot | The numbers of all garages, a second old at most | History |

## 11. Data model

```mermaid
erDiagram
  GARAGES ||--|{ SPOTS : has
  GARAGES ||--o{ GATEWAYS : trusts
  SPOTS ||--o{ READINGS : reports
  SPOTS ||--o{ RESERVATIONS : "is held by"
  DRIVERS ||--o{ RESERVATIONS : makes
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `garages` | `name`, `latitude`, `longitude` | |
| `spots` | `garage_id`, `level`, `number`, `occupied`, `last_reading_at` | `(garage_id, level, number)` is unique. `occupied` belongs to the *newest* reading |
| `gateways` | `garage_id`, `key_hash`, `deleted_at` | `key_hash` is unique |
| `readings` | `spot_id`, `recorded_at`, `occupied`, `received_at` | Key `(spot_id, recorded_at)`. Partitioned by day of `recorded_at` |
| `drivers` | `email`, `password_hash` | `lower(email)` is unique |
| `reservations` | `spot_id`, `driver_id`, `status`, `created_at`, `expires_at`, `ended_at` | At most one row with `held` for a spot, and one for a driver |
| `idempotency_keys` | `driver_id`, `key`, `request_hash`, `status`, `body` | `(driver_id, key)` is unique |

`spots` changes 333 times per second, and `readings` only grows. Think about both when you choose indexes.

## 12. Important sequences

### From a batch to "saved"

```mermaid
sequenceDiagram
  participant A as Gateway A
  participant B as Gateway B
  participant Q as Queue
  participant W as Worker
  participant DB as PostgreSQL
  A->>Q: 100 readings, waits
  B->>Q: 40 readings, waits
  Note over Q: Full? Then 429 at once
  W->>Q: take what is there, wait 20 ms at most
  W->>DB: BEGIN
  W->>DB: INSERT 140 readings, skip known ones
  W->>DB: UPDATE spots, only if newer, sorted by ID
  W->>DB: held and a car on it? arrived
  W->>DB: NOTIFY the garages
  W->>DB: COMMIT
  W-->>A: 200, stored 100
  W-->>B: 200, stored 38, duplicates 2
```

### A hold, and its end

```mermaid
sequenceDiagram
  participant D as Dana
  participant A as API
  participant DB as PostgreSQL
  participant E as Emil
  D->>A: POST /reservations
  A->>DB: lock Dana, pick and lock a free spot, INSERT held
  A-->>D: 201, spot P1-007 until 08:15
  Note over A,DB: 08:15:00. The job that cleans up is asleep
  E->>A: POST /reservations, 08:15:01
  A->>DB: a hold that is over is no hold. End it, and give the spot to Emil
  A-->>E: 201, spot P1-007 until 08:30
```

### The end of an instance

```mermaid
sequenceDiagram
  participant K as Docker
  participant S as Service
  participant L as HAProxy
  K->>S: SIGTERM
  S->>S: /readyz says 503, everything else works
  L->>S: is it ready? No. Send nobody there
  S->>S: wake up all clients that wait, and answer them
  S->>S: close the door, finish open requests
  S->>S: close the queue, workers save the rest
  S->>S: stop jobs, close the pool
  S-->>K: exit 0, after less than 10 s
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `POST /auth/login` | everybody | Accounts of drivers |
| `GET /garages`, `GET /garages/{garage_id}` | everybody | Search, live numbers |
| `GET /garages/{garage_id}/occupancy` | everybody | Live numbers, and waiting for a change |
| `GET /garages/{garage_id}/spots` | everybody | Each spot with its status |
| `POST /telemetry/batches` | gateway | Send readings |
| `POST /reservations`, `GET /reservations/{reservation_id}`, `DELETE /reservations/{reservation_id}`, `GET /me/reservations` | driver | Hold a spot |
| `POST /garages`, `POST /garages/{garage_id}/gateways`, `DELETE /gateways/{gateway_id}` | operator | Set up |
| `GET /garages/{garage_id}/usage`, `GET /spots/{spot_id}/readings`, `GET /operations/partitions` | operator | History |
| `GET /healthz`, `GET /readyz`, `GET /version`, `GET /metrics` | nobody | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| A stolen gateway sends lies about other garages | A key belongs to one garage. Spots of others are `unknown_spot`, whether they exist or not |
| A key is lost | It can be deleted, and stops working on all instances within 5 seconds |
| Keys in the database are read | Only SHA-256 of a random key with 128 bits or more is stored |
| A body of 2 GB | The size is checked first, before the key, and while reading |
| A million readings with a time next year | At most 60 seconds ahead. A partition is never made because a reading asks for it |
| Somebody opens 100,000 waiting requests | A limit for each instance, and a limit for each address in HAProxy |
| The profiler shows memory and secrets | `pprof` listens on another port, which is not published |
| A slow client that sends one byte per minute | Timeouts for headers, body and answer |
| Somebody follows a driver | Reservations are seen only by their driver. Live numbers contain no names |

## 15. Infrastructure

Docker Compose with PostgreSQL, two instances of the service, HAProxy, a container for migrations that ends, Prometheus, Grafana and GlitchTip. Versions are in the [baseline](../BASELINE.md#1-versions), and HAProxy is 3.4 (LTS). No cloud account is needed.

HAProxy is here because it asks each instance for `/readyz` itself. The open source version of nginx does not do this.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [HTTP](../../01-http-fundamentals/01-http/), [Request lifecycle](../../01-http-fundamentals/04-request-lifecycle/), [Idempotency](../../01-http-fundamentals/16-idempotency/) |
| 03 | [Errors and validation](../../03-api-development/02-errors-and-validation/) |
| 04 | [SQL vs NoSQL](../../04-databases/02-sql-vs-nosql/), [Query plans](../../04-databases/04-query-plans/), [Connection pools](../../04-databases/08-orms-and-connection-pools/), [Replication and sharding](../../04-databases/10-replication-and-sharding/) |
| 07 | [Measuring performance](../../07-performance-scalability/01-measuring-performance/), [Workers](../../07-performance-scalability/03-workers-and-cluster/), [Scaling](../../07-performance-scalability/05-scaling/), [Load shedding](../../07-performance-scalability/11-load-shedding/) |
| 08 | [Dependencies and the supply chain](../../08-security/12-dependencies/) |
| 11 | [Containers](../../11-devops/01-containers/), [Docker images](../../11-devops/02-docker-images/) |
| 12 | [Structured logging](../../12-monitoring/02-structured-logging/), [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [Histograms](../../12-monitoring/05-histograms-and-percentiles/), [Dashboards](../../12-monitoring/06-dashboards/), [Error tracking and profiling](../../12-monitoring/10-error-tracking-and-profiling/) |
| 13 | [Integration tests](../../13-testing/04-integration-tests/) |
| 14 | [Configuration](../../14-production-engineering/01-configuration/), [Startup and warm-up](../../14-production-engineering/03-startup-and-warm-up/), [Capacity planning](../../14-production-engineering/05-capacity-planning/) |
| 15 | [Git internals](../../15-development-workflow/01-git-internals/), [Linting](../../15-development-workflow/06-linting-and-static-analysis/), [Dependencies and versioning](../../15-development-workflow/08-dependencies-and-versioning/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Go in the version of the [baseline](../BASELINE.md#1-versions), Docker with Compose, Git
- 3 GB of free memory for Docker, and 5 GB of disk
- The basics of Go: structs, interfaces, errors, goroutines, channels. The [Tour of Go](https://go.dev/tour/) is enough to begin
- Node 22.18 or newer, only for the acceptance tests

## 18. Set up

1. Create an empty repository outside this course, for example `parkpulse/`.
2. Copy [openapi.yaml](openapi.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--a-foundation-in-go). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL` | PostgreSQL | required, secret | Compose |
| `DB_POOL_MAX` | Connections per instance | `20` | `20` |
| `HTTP_ADDR` | Public port | `:8080` | `:8080` |
| `ADMIN_ADDR` | Port for `pprof`, never published | `127.0.0.1:9100` | `:9100` |
| `JWT_SECRET` | At least 32 bytes | required, secret | Compose |
| `ACCESS_TOKEN_TTL_SECONDS` | Life of a token | `3600` | `3600` |
| `OPERATOR_KEY_SHA256` | SHA-256 of the key of the operators, in hex | required, secret | see [acceptance](acceptance/README.md#your-operator-key) |
| `REQUEST_TIMEOUT_MS` | Longest time for the database in one request | `5000` | `2000` |
| `INGEST_WORKERS` | Goroutines that save readings | `4` | `1` |
| `INGEST_QUEUE_BATCHES` | Batches that may wait | `256` | `8` |
| `INGEST_FLUSH_ROWS` | A transaction has at most about this many readings | `5000` | `1000` |
| `INGEST_FLUSH_MS` | A worker waits this long for more | `20` | `20` |
| `READING_MAX_AGE_HOURS` | Older readings are rejected | `168` | `168` |
| `RETENTION_DAYS` | Older partitions are dropped | `30` | `30` |
| `PARTITIONS_AHEAD_DAYS` | Days that are prepared | `7` | `7` |
| `SENSOR_SILENT_SECONDS` | Then a sensor counts as broken | `300` | `20` |
| `HOLD_SECONDS` | Time to reach the spot | `900` | `8` |
| `SHUTDOWN_DELAY_MS` | `/readyz` says `503`, and everything else works | `5000` | `1000` |
| `SHUTDOWN_TIMEOUT_MS` | Then open requests are cut | `15000` | `8000` |
| `CORS_ORIGINS` | Origins of web apps | required | `http://localhost:5173` |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait       # everything, with two instances
go test -race ./...            # your own tests
go run ./cmd/parkpulse seed    # the amount of data from section 9
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8081 npx tsx --test "16-capstone/10-parkpulse-gin/acceptance/*.test.ts"
```

`8081` is the port of *one* instance here. See [acceptance/README.md](acceptance/README.md) for the reason, for the variables, and for running one milestone at a time.

## 20. When you are done

- You can send five times too much, and show a flat line for memory.
- You can stop an instance during the load, and prove that no confirmed reading is lost.
- You can show in `EXPLAIN` how many of 38 partitions a query touches.
- You can explain why fifty drivers got three spots, and which of your locks made it so.
- You can say how many readings per second one core saves, and what breaks first at three times the traffic.

---

← [LearnLoop](../09-learnloop-nestjs/) · [Build it: milestones](milestones.md) →
