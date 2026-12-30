# Prompt: Build Module 16 — Capstone (14 real-world backend projects)

> Paste everything below the line into a new session opened at the root of this repository.

---

## Role and goal

You are a senior backend engineer and course author. Create **Module 16 — Capstone** for this repository: **14 real-world backend projects** that make the learner use what Modules 01–15 teach, in the kind of products people use every day.

There are no beginner projects. **10 are intermediate and 4 are advanced.** They are spread over four stacks: **Python FastAPI, Node.js Express (TypeScript), NestJS and Go Gin**. Go Gin has exactly 2 projects.

**Mode:** `briefs` (default) or `briefs+reference`. In `briefs` mode the learner builds each project from a complete spec, milestones and black-box acceptance tests. In `briefs+reference` mode you also write a working reference implementation for each project. Unless told otherwise, use `briefs`.

## Read this first: the repository

Before writing anything, study the repository so the capstone fits it:

1. Read the root `README.md` and all 15 module `README.md` files (`01-http-fundamentals/` … `15-development-workflow/`).
2. List every topic folder (`NN-module/NN-topic/`). There are 156. Each one must be used by at least one project (see "Coverage" below).
3. Read 3–4 topic lessons from different modules to learn the house style, for example `04-databases/06-isolation-and-locking/README.md`, `07-performance-scalability/08-rate-limiting/README.md` and `15-development-workflow/08-dependencies-and-versioning/README.md`.

House style: plain English, short sentences, concrete numbers, tables over prose, one real-world analogy per project, no filler, no marketing words. Link back to the exact topic a requirement comes from, with relative paths such as `[isolation levels](../../04-databases/06-isolation-and-locking/)`.

The topics' own code uses only Node built-ins. **The capstone deliberately breaks that rule:** here the learner uses real frameworks, real databases and real infrastructure, all runnable locally with Docker Compose and no paid cloud account.

## The 14 projects

Use these projects, stacks and levels. You may rename a project or adjust features, but keep the stack and level split, the daily-life setting and the hard problems. Use original product names; do not copy a real company's brand.

### Intermediate (10)

| # | Project | Stack | Daily-life setting | The hard problems |
|---|---|---|---|---|
| 01 | **ClinicBook** | FastAPI | Booking a doctor's appointment | No double booking under concurrency (isolation, `SELECT … FOR UPDATE` or exclusion constraint), time zones and DST, reminder jobs from a Postgres queue (`SKIP LOCKED`), cancellation idempotency, patient/doctor/admin RBAC, JWT + refresh-token rotation |
| 02 | **PantryPal** | FastAPI | Recipes and the grocery list | Image upload to S3-compatible storage (MinIO) with safe image processing and thumbnails, Postgres full-text search with typo tolerance and accents ("cafe" finds "café"), Redis cache-aside with invalidation, ETags and `Cache-Control`, CDN headers, "import recipe from URL" protected against SSRF |
| 03 | **SplitEasy** | FastAPI | Splitting bills with friends | Money as integers or decimals with a double-entry ledger, splits that always sum exactly (property-based tests with Hypothesis), idempotency keys on payments, incoming payment-provider webhooks with signature checks, streamed CSV export as a long-running job with progress, audit log |
| 04 | **ParcelTrack** | Express | Tracking a delivery | Public API with API keys, per-key rate limits and versioning, live status via SSE, outgoing signed webhooks to merchants with retries, backoff and dead letters, SSRF-safe webhook URLs, OpenAPI as the contract, keyset pagination over large event history |
| 05 | **DocDrop** | Express | Storing and sharing files | Resumable direct uploads with presigned URLs, range downloads, streaming without buffering, quotas, share links with expiring signed tokens, folder sharing with ReBAC, dangerous files (zip bombs, wrong MIME, huge images), thumbnailing in worker threads, keeping the event loop free |
| 06 | **GymFlow** | Express | Gym membership and class booking | Subscriptions billed through a mock payment provider (webhooks, retries, dunning), monthly renewals with cron that runs once across many instances, class waitlists with fairness, QR check-in with signed short-lived codes, feature flags for a gradual rollout, cookie sessions with CSRF protection for the staff web app |
| 07 | **HireHub** | NestJS | Searching and applying for jobs | Elasticsearch/OpenSearch search with relevance tuning and facets, index kept in sync through the outbox pattern, login with OpenID Connect (Keycloak), ABAC (recruiters see only their company's applicants), modular monolith with clear boundaries, a zero-downtime expand/contract migration on a large table |
| 08 | **DeskFlow** | NestJS | Customer-support helpdesk (multi-tenant SaaS) | Tenant isolation with Postgres row-level security, per-tenant SSO (OIDC/SAML) and SCIM provisioning, GraphQL with DataLoader (no N+1), WebSocket updates for agents, SLA timers and fair scheduling across tenants with BullMQ, XSS-safe rich-text tickets with CSP |
| 09 | **LearnLoop** | NestJS | Online video courses | Upload and processing pipeline as a workflow (transcode with ffmpeg, thumbnails, captions) with retries per step, RabbitMQ between services, signed playback URLs behind a CDN, progress tracking at high write rates, coupons with race-free limited redemptions, catalog caching |
| 10 | **ParkPulse** | Go Gin | Finding and reserving a parking spot | High-rate sensor telemetry ingest with batching and backpressure, time-partitioned Postgres tables, goroutine worker pools, reservations with holds that expire, Prometheus metrics and graceful shutdown, a small distroless image |

### Advanced (4)

Each advanced project is several services, runs on a local Kubernetes cluster (kind or k3d), and has measured targets.

| # | Project | Stack | Daily-life setting | The hard problems |
|---|---|---|---|---|
| 11 | **AskDocs** | FastAPI | Searching a company's internal knowledge | Hybrid search (BM25 + vectors with pgvector or OpenSearch k-NN) with a local embedding model, relevance measured with a judged query set (NDCG, recall@k), change data capture (Debezium) into the index with crash-safe resume, permission-aware results, async ingestion workers, OpenTelemetry traces end to end, SLOs with burn-rate alerts |
| 12 | **FlashCart** | Express | Flash sales in online shopping | Order, inventory, payment and shipping services, inventory reservation with atomic Redis scripts, stampede and hot-key protection, a saga with compensations, outbox to Kafka (or Redpanda) with idempotent consumers, circuit breakers and timeouts to the payment provider, load shedding, consumer-driven contract tests, a load test with a target (for example 2,000 checkout requests/s at p99 < 300 ms on a laptop) and a capacity plan |
| 13 | **PayWave** | NestJS | A digital wallet and payments | Event-sourced accounts with CQRS read models, double-entry ledger with nightly reconciliation, mTLS between services, MFA (TOTP + passkeys) for risky actions, field-level encryption and secrets from Vault, a written threat model, mutation testing on the ledger, point-in-time restore drill with measured RPO/RTO, canary deploys with automatic rollback |
| 14 | **RideNow** | Go Gin | Ride hailing | Driver locations over WebSockets, geospatial matching (Redis GEO or H3 cells), city cells spread with consistent hashing, gRPC between dispatch and pricing (surge), Kafka for trip events, CAP trade-offs written down, HPA autoscaling under load, a chaos experiment with abort conditions, and a game-day incident with a blameless postmortem |

### Stack conventions

Use current stable or LTS versions and check them before writing; do not pin from memory.

| Stack | Use |
|---|---|
| FastAPI | Python 3.13+, `uv`, Pydantic v2, SQLAlchemy 2 (async) + Alembic, pytest + httpx, Hypothesis, ruff + mypy (strict) |
| Express | Node LTS, Express 5, TypeScript strict, Zod, Drizzle or Prisma, `node:test` or Vitest + Supertest, ESLint with type-aware rules |
| NestJS | NestJS current, TypeScript strict, Prisma or TypeORM, BullMQ, `@nestjs/swagger`, Jest or Vitest |
| Go Gin | Go current stable, Gin, pgx + sqlc, golang-migrate, `testing` + testcontainers-go, golangci-lint |
| Shared infra (Docker Compose) | Postgres, Redis, MinIO, Kafka/Redpanda, RabbitMQ, OpenSearch, Keycloak, Mailpit, Prometheus, Grafana, Loki, Tempo, OpenTelemetry Collector, Vault (only what each project needs) |

## Baseline: every project, both levels

Write this once in `16-capstone/BASELINE.md` and link it from every project. A project is not done until it meets the baseline:

- **Code and workflow:** trunk-based Git with Conventional Commits, small PRs, CODEOWNERS, lint and strict types, pre-commit hooks that check staged content, committed lockfile, Renovate or Dependabot config, at least two ADRs.
- **API:** OpenAPI contract, consistent errors (RFC 9457 problem details), validation at the edge, pagination, idempotency on unsafe retries.
- **Data:** migrations in version control, indexes justified with `EXPLAIN`, connection pool sized on purpose, seed script with realistic volumes (at least 100k rows where it matters).
- **Security:** a short threat model, passwords hashed with Argon2id or bcrypt, secrets never in Git, security headers, CORS on purpose, dependency scanning in CI, access-control tests.
- **Reliability:** timeouts on every outgoing call, retries with backoff and jitter only where safe, graceful shutdown on SIGTERM, health and readiness endpoints, configuration validated at startup.
- **Observability:** structured JSON logs with request IDs and no secrets, RED metrics for Prometheus, one Grafana dashboard, error tracking.
- **Testing:** unit, integration against a real database (testcontainers), API tests, test data factories, tests isolated so they can run in parallel.
- **Delivery:** multi-stage Docker image, `docker compose up` brings up everything, CI (GitHub Actions) under 10 minutes running lint, types, tests and image build.

Advanced projects also need: Kubernetes manifests or a Helm chart with probes, requests/limits and an HPA; Terraform for at least one piece of infrastructure (a local provider or LocalStack is fine); distributed tracing; SLOs with burn-rate alerts; a load test with a written result; a chaos experiment; a disaster-recovery drill; an incident runbook.

## Folder structure

```
16-capstone/
  README.md                 # overview, how to choose an order, level and stack table, links
  BASELINE.md               # the baseline above
  COVERAGE.md               # all 156 topics → project(s) and the milestone that uses them
  tools/check-coverage.ts   # fails if any topic folder is missing from COVERAGE.md (run with npx tsx)
  01-clinicbook-fastapi/
  02-pantrypal-fastapi/
  …
  14-ridenow-gin/
```

Every project folder contains:

| File | Contents |
|---|---|
| `README.md` | The brief: the daily-life story (who uses it and when), real-world analogy, scope and non-goals, functional requirements, non-functional requirements with numbers (latency, throughput, data volume, availability), architecture diagram (Mermaid), data model, main sequence diagrams, list of the modules and topics it practises (linked), prerequisites |
| `openapi.yaml` | The API contract (plus `.proto` files for gRPC and the GraphQL schema where used) |
| `milestones.md` | 6–10 ordered milestones. Each says what to build, which topics it uses, and the acceptance criteria that prove it is done |
| `acceptance/` | Black-box tests in TypeScript (run with `npx tsx`, using only `fetch` and Node built-ins) that hit the running service and check each milestone's criteria. They must work against any correct implementation in any of the four stacks, so they test behaviour through the contract, never internals. Include concurrency checks (for example 50 parallel bookings for one slot, exactly 1 succeeds) |
| `hints.md` | Design hints per milestone, the traps to avoid and links to the relevant topics. No full solutions |
| `rubric.md` | Self-grading: what "works", "production-ready" and "excellent" look like for each area |
| `interview.md` | How to present the project in an interview: the 2-minute pitch, the trade-offs to discuss, 10 likely follow-up questions with model answers |
| `reference/` | Only in `briefs+reference` mode: a working implementation that passes `acceptance/` and meets the baseline |

## Coverage

`COVERAGE.md` is a table with one row per topic folder (all 156, grouped by module): topic, project(s), milestone. Every topic must appear at least once, and the important ones (transactions, isolation, caching, auth, rate limiting, outbox, observability, testing) several times across stacks. `tools/check-coverage.ts` reads the topic folders from disk and fails if any is missing from the table. Run it after every project.

Also add a short "Stack coverage" table showing that each framework's own way of doing things is practised at least once: FastAPI dependencies and background tasks, Express middleware and error handlers, NestJS modules, guards, interceptors and pipes, Gin middleware and context cancellation.

## How to work

The output is large, so work in phases and check each one before moving on:

1. **Plan:** write `16-capstone/README.md`, `BASELINE.md` and a first `COVERAGE.md` from the project table above. Run the coverage check, close the gaps by adjusting milestones, and show me the plan before continuing.
2. **Projects:** build them one at a time in order 01 → 14. After each one: validate `openapi.yaml`, make sure the acceptance tests typecheck with the repo's `npm run typecheck`, update `COVERAGE.md`, run the coverage check, and give a 3-line summary.
3. **Finish:** update the root `README.md` so Module 16 links to `16-capstone/` and the progress tracker entry for M16 is a link. Do a final link check over all new Markdown files.

Rules:

- Increase difficulty within each level. Intermediate projects each use at least 6 modules; advanced projects each use at least 10.
- Every non-functional requirement has a number and a way to measure it.
- Prefer one hard problem done properly over five features done shallowly.
- Do not invent library APIs. If you are unsure of an API or version, check the official docs.
- Do not commit; I will review and commit myself.
