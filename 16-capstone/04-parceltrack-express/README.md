# Project 04 — ParcelTrack

> Shops connect their software to your API. You will never meet these programmers, and you cannot fix their code. So your API has to be clear, stable, and suspicious.

**Stack:** Express 5, TypeScript, PostgreSQL, Redis · **Level:** Intermediate · **Milestones:** 8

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

ParcelTrack is the tracking platform of a delivery company. Shops announce parcels through a public API. Scanners in depots and vans report where each parcel is. The recipient watches a page that updates by itself, and the shop's software gets a message for each change.

Your users are mostly programs. This changes everything: a program does not read your announcement, does not wait politely, and still calls the old version years later.

## 2. A day at the depot

- A shop with a bug in a loop sends 500 requests per second. The other shops must not notice.
- A driver scans 80 parcels in a cellar without a signal. The scans arrive an hour late, after "delivered".
- Mrs. Kaya has the tracking page open on her phone. The train goes into a tunnel. When it comes out, the page must show what she missed.
- A shop's server is down for an hour because of an update. No message may be lost.
- Somebody publishes a key on GitHub by accident. It must be replaced without stopping the shop.
- Somebody registers `https://169.254.169.254/` as a webhook address, and hopes that your server fetches its own cloud credentials.
- You want to rename a field. 400 shops use the old name.

## 3. Who uses it

| User | Signs in with | Can |
|------|---------------|-----|
| Shop (merchant) | API key with scopes | Announce and read own parcels, manage own keys and webhooks |
| Operator, scanners | API key of the delivery company | Create merchants, report scans |
| Recipient | The secret link | See status and places of one parcel, without name and address |

## 4. Real-world analogy

**A hotel with key cards.**

Each card opens certain doors (**scopes**). The reception can block one card without changing the locks (**revoking**), and during a change both cards work for a day (**rotation with overlap**). Nobody can open all doors in one minute (**rate limit**). The hotel calls the guests' offices with messages, and calls again if nobody answers (**webhooks with retries**). But it does not dial a number that turns out to be its own safe (**SSRF**).

## 5. Scope

- API keys with scopes, expiry, rotation and revocation
- Parcels, and a history of scans that can arrive late, twice and in any order
- Lists over a million events, with cursors
- Two versions of the API side by side, one with an end date
- Rate limits for each key, shared by two instances
- A public tracking page with live updates
- Signed webhooks with retries, dead letters and replay
- Protection against webhook addresses inside your own network

## 6. Not in scope

| Left out | Why |
|----------|-----|
| User accounts and passwords | Practised in [ClinicBook](../01-clinicbook-fastapi/). Here, the callers are programs |
| Labels, prices, routes, maps | They add work, but no new problem |
| Changing or cancelling a parcel | One writer (the scanners) is enough to learn from |
| Deleting personal data | In production you would delete names and addresses some months after delivery. Write it into your threat model |
| A web page | The API and the live stream are enough. Try the stream with `curl -N` |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | Every request needs a key with the right scope. A key is shown once and stored as a hash |
| F2 | A key can be replaced while the old one keeps working for a chosen time. A revoked key stops working at once |
| F3 | Nobody can create a key that can do more than their own |
| F4 | The status of a parcel follows the scan with the latest time, and not the scan that arrives last |
| F5 | A scan with a known `scan_id` changes nothing |
| F6 | Paging through a list while new events arrive gives no duplicates and no gaps |
| F7 | `/v1` and `/v2` show the same data. `/v1` keeps its old names and announces its end in each response |
| F8 | Each key of a merchant has its own limit. `429` says when to come back |
| F9 | The live stream sends each event once and in order, and continues after a lost connection |
| F10 | Each change of status is sent to the shop's endpoints, signed, at least once |
| F11 | Failed messages are repeated for about 4 hours. Then they are kept as dead, and can be sent again |
| F12 | One shop's broken server does not delay the messages of the others |
| F13 | No webhook reaches a private address, not even through DNS or a redirect |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Two API instances behind a load balancer. A stream on one of them shows scans that came in through the other.
- A scan is accepted while Redis is down. Messages and live updates then arrive later, but they arrive.
- The names of recipients appear in no log, no webhook and no public response.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Announce a parcel | p95 under 100 ms at 100 req/s | k6, 5 min |
| A page of 100 events, out of 1,000,000 | p95 under 50 ms at 50 req/s, at any depth | k6, and `shipments.test.ts` with `SEEDED=true` |
| Key check and rate limit together | Under 5 ms at p95 | k6 against `GET /v2/api-keys/current` |
| Scan until it is on the recipient's screen | p95 under 1 s | Your own script: time of the scan and time in the stream |
| Scan until the first webhook attempt | p95 under 2 s at 50 scans/s | Metric in the worker |
| 2,000 open streams on one instance | Event-loop lag p99 under 50 ms | `sse.test.ts` with `SSE_LOAD=true` |
| 500 deliveries to one server | At most 10 connections | `webhooks.test.ts` |
| Seed data | One merchant with 200,000 parcels and 1,000,000 events | Count query |

## 10. Architecture

```mermaid
flowchart LR
  shop([Shop's software]) --> lb[nginx]
  scan([Scanners]) --> lb
  phone([Recipient]) -->|live stream| lb
  lb --> a1[API 1]
  lb --> a2[API 2]
  a1 & a2 --> pg[(PostgreSQL<br/>parcels, events, deliveries)]
  a1 & a2 <--> redis[(Redis<br/>limits, news, queue)]
  worker[Worker<br/>BullMQ] <--> redis
  worker --> pg
  worker -->|signed webhooks| hook([Shop's server])
```

PostgreSQL holds the truth. Redis only makes things fast. If you delete everything in Redis, no message is lost.

## 11. Data model

```mermaid
erDiagram
  ACCOUNTS ||--|{ API_KEYS : has
  ACCOUNTS ||--o{ SHIPMENTS : announces
  SHIPMENTS ||--|{ EVENTS : "has a history of"
  ACCOUNTS ||--o{ WEBHOOK_ENDPOINTS : registers
  WEBHOOK_ENDPOINTS ||--o{ DELIVERIES : receives
  EVENTS ||--o{ DELIVERIES : causes
  DELIVERIES ||--o{ ATTEMPTS : "is tried in"
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `accounts` | `type`, `name`, `rate_per_second`, `burst` | |
| `api_keys` | `public_id`, `secret_hash`, `scopes`, `expires_at`, `revoked_at`, `last_used_at` | `public_id` is unique. There is no column for the key itself |
| `shipments` | `account_id`, `tracking_number`, `tracking_token`, `status`, `status_at`, recipient | Number and token are unique |
| `events` | `id`, `shipment_id`, `account_id`, `type`, `occurred_at`, `recorded_at`, `scan_id`, `status_after` | `scan_id` is unique. IDs of one parcel grow in the order of the commits |
| `idempotency_keys` | `account_id`, `key`, `fingerprint`, `response` | `(account_id, key)` is unique |
| `webhook_endpoints` | `url`, `event_types`, `enabled`, encrypted secrets | |
| `deliveries` | `endpoint_id`, `event_id`, `payload`, `status`, `next_attempt_at`, `round` | `(endpoint_id, event_id)` is unique |
| `attempts` | `delivery_id`, `at`, `response_status`, `error`, `duration_ms` | |

## 12. Important sequences

### From the scan to the phone and the shop

```mermaid
sequenceDiagram
  participant S as Scanner
  participant A as API 1
  participant DB as PostgreSQL
  participant R as Redis
  participant B as API 2
  participant W as Worker
  S->>A: POST /v2/scans
  A->>DB: lock parcel, event, status, deliveries, COMMIT
  A-->>S: 200 recorded
  A->>R: "parcel 7 has news", queue jobs
  R-->>B: "parcel 7 has news"
  B->>DB: events of parcel 7 after ID 41
  B-->>B: write to each open stream
  R-->>W: job
  W->>DB: load delivery
  W->>W: check address, sign, send
  W->>DB: attempt, "delivered"
```

### A delivery

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> delivered: 2xx
  pending --> pending: failed, attempts left
  pending --> dead: last attempt failed, 410, or endpoint disabled
  dead --> pending: replay
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Scope | Purpose |
|---|---|---|
| `POST /v2/merchants` | `merchants:write` | New shop with a first key |
| `GET /v2/api-keys/current` | none | Which key is this? |
| `GET`, `POST /v2/api-keys`, `DELETE /{id}`, `POST /{id}/rotate` | `keys:manage` | Keys |
| `POST /v2/shipments` | `shipments:write` | Announce a parcel |
| `GET /v2/shipments`, `/{id}`, `/{id}/events`, `GET /v2/events` | `shipments:read` | Read |
| `POST /v2/scans` | `scans:write` | Up to 100 scans at once |
| `GET /track/{token}`, `/stream` | public | Page data and live stream |
| `/v2/webhook-endpoints`, `/v2/webhook-deliveries` | `webhooks:manage` | Endpoints, secrets, deliveries, replay |
| `/v1/shipments` | as in v2 | The old version |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | none | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| A stolen database | Only hashes of the keys. Webhook secrets are encrypted, because you need them again for signing |
| A key in a public repository | A fixed prefix (`ptk_`) that scanners can find, rotation, revocation within one request |
| A key with too much power | Scopes, and nobody can give away more than they have |
| Guessing parcels | The public link has a random token of 128 bits. The tracking number alone opens nothing |
| Reading another shop's data | The account is part of each query. Others get `404` |
| Your worker as a tool against you | Addresses are checked for each connection. No redirects, only port 443, and the answer's body is never shown |
| Forged messages to the shop | HMAC signature with time and ID, as in [Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md) |
| Too many requests or open streams | A limit for each key, and a maximum number of streams per process |
| Secrets in logs | No keys, no tracking tokens, no names. The access log contains the route, not the URL |

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, nginx, two API containers, one worker, Prometheus and Grafana. Versions are in the [baseline](../BASELINE.md#1-versions). No cloud account is needed.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [HTTP](../../01-http-fundamentals/01-http/), [Request lifecycle](../../01-http-fundamentals/04-request-lifecycle/), [Response headers](../../01-http-fundamentals/07-response-headers/), [Keep-alive](../../01-http-fundamentals/12-keep-alive/) |
| 02 | [API keys](../../02-authentication-authorization/10-service-authentication/) |
| 03 | [Pagination](../../03-api-development/03-pagination-and-filtering/), [Versioning](../../03-api-development/04-versioning-and-evolution/), [Server-Sent Events](../../03-api-development/09-server-sent-events/), [Webhooks](../../03-api-development/10-webhooks/) |
| 04, 06 | [Indexing](../../04-databases/03-indexing/), [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Outbox](../../06-backend-architecture/08-outbox-and-idempotent-consumers/) |
| 07 | [Event loop](../../07-performance-scalability/02-event-loop/), [Load balancing](../../07-performance-scalability/06-load-balancing/), [Rate limiting](../../07-performance-scalability/08-rate-limiting/), [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/) |
| 08 | [Injection](../../08-security/02-injection/), [SSRF](../../08-security/07-ssrf/) |
| 09 | [BullMQ](../../09-background-processing/03-bullmq/), [Dead letters](../../09-background-processing/04-retries-and-dead-letters/) |
| 13, 15 | [API tests](../../13-testing/05-api-tests/), [Conventional Commits](../../15-development-workflow/04-commits-and-conventional-commits/), [Git hooks](../../15-development-workflow/07-git-hooks-and-automation/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Node.js in the version of the [baseline](../BASELINE.md#1-versions), Docker with Compose, Git
- TypeScript, `async`/`await` and streams
- SQL transactions, and what a row lock is

## 18. Set up

1. Create an empty repository outside this course, for example `parceltrack/`.
2. Copy [openapi.yaml](openapi.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--foundation). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL` | PostgreSQL | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `REDIS_URL` | Redis | required, secret | Compose |
| `PUBLIC_BASE_URL` | Start of `tracking_url` | required | `http://localhost:8080` |
| `CURSOR_SIGNING_KEY` | Protects cursors | required, secret | any test key |
| `WEBHOOK_ENCRYPTION_KEY` | Encrypts webhook secrets, 32 bytes in Base64 | required, secret | any test key |
| `WEBHOOK_TIMEOUT_MS` | Total time for one attempt | `10000` | `1000` |
| `WEBHOOK_RETRY_DELAYS_MS` | Pauses between the attempts | `5000,30000,120000,600000,1800000,3600000,7200000` | `200,400,800` |
| `WEBHOOK_SECRET_OVERLAP_SECONDS` | How long the old secret also signs | `86400` | `3` |
| `WEBHOOK_PRIVATE_ALLOWLIST` | Private addresses that are allowed, as `host:port` | empty | see [acceptance/README.md](acceptance/README.md) |
| `SSE_HEARTBEAT_SECONDS` | Pause between signs of life | `15` | `1` |
| `SSE_MAX_STREAMS` | Per process | `5000` | `5000` |
| `V1_DEPRECATED_AT`, `V1_SUNSET_AT` | Dates for the headers of `/v1` | required | two dates, the second one in the future |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including two APIs and the worker
npm test                          # your own tests
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 OPERATOR_API_KEY=ptk_… npx tsx --test "16-capstone/04-parceltrack-express/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables and for running one milestone at a time.

## 20. When you are done

- You can switch off a shop's server for an hour, and afterwards show that nothing is missing.
- You can say why your service does not connect to `169.254.169.254`, at each of the three places where somebody could try.
- You can read page 10,000 of a list as fast as page 1, and show the query plan.
- You can rename a field, and the 400 old shops do not notice.

---

← [SplitEasy](../03-spliteasy-fastapi/) · [Build it: milestones](milestones.md) →
