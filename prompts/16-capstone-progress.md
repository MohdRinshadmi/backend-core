# Module 16 — Capstone progress (working notes, not curriculum)

Source prompt: [16-capstone-prompt.md](16-capstone-prompt.md). Mode: **briefs** (no reference implementations).

## Correction from the user (governs all projects)

Only write the capstone documents and a step-by-step guide to building each backend. Never implement a project here, not even a temporary one for checking tests. The user builds the projects separately.

## Decisions taken in Phase 1/2

| Decision | Choice |
|---|---|
| OpenAPI validation | `npx --yes @redocly/cli@2.99.0 lint <file>`; no package.json change |
| Extra tool files | `tools/check-links.ts`, `tools/acceptance-kit.ts`, `tools/acceptance-kit.test.ts` |
| JSON naming | `snake_case` everywhere |
| Webhook signatures | Standard Webhooks v1 (`webhook-id`, `webhook-timestamp`, `webhook-signature: v1,<base64>`), tolerance 5 min |
| Object storage | MinIO repo archived (checked 2026-12-29) → SeaweedFS default, S3 API only |
| Kafka | Redpanda broker; Node client `@confluentinc/kafka-javascript` (kafkajs unmaintained since 2023) |
| TypeScript in learner projects | 6.0.3 (typescript-eslint 8.79 peer `<6.1.0`) |
| Kubernetes | kind for all advanced projects |
| WebSocket auth | `POST /ws-tickets` → single-use ticket (30 s) in `?ticket=` |
| Test-only behaviour | Short TTLs via env in `APP_ENV=test`; no backdoor endpoints |

## Phase status

- [x] Phase 1 — inspection (156 topics, 15 modules)
- [x] Phase 2 — foundation (README, BASELINE, COVERAGE, tools)
- [x] Phase 3 — projects 01 → 14
- [x] Phase 4 — root README, final validation

## Project plan (milestones and acceptance files are referenced by COVERAGE.md — keep in sync)

| # | Milestones | Acceptance files |
|---|---|---|
| 01 ClinicBook | M1 Foundation & contracts · M2 Accounts, JWT & refresh rotation · M3 Roles & access control · M4 Schedules & time zones · M5 Concurrency-safe booking · M6 Idempotent booking API · M7 Availability search at scale · M8 Reminders & background work · M9 Hardening & operations | foundation, auth, access-control, schedules, booking-concurrency, idempotency, availability, reminders, hardening |
| 02 PantryPal | M1 Foundation & recipe API · M2 Secure image uploads · M3 Image processing pipeline · M4 Full-text & typo-tolerant search · M5 Redis caching · M6 HTTP caching & compression · M7 Safe recipe import · M8 Performance & operations | foundation, recipes, uploads, image-pipeline, search, caching, http-caching, import-ssrf |
| 03 SplitEasy | M1 Foundation, groups & access · M2 Double-entry ledger & money · M3 Property-based testing · M4 Settlements & payment idempotency · M5 Signed payment webhooks · M6 Tamper-evident audit log · M7 Background CSV exports · M8 Mutation testing & bisect · M9 Operations & backups | foundation, groups-access, ledger, settlements, webhooks, audit-log, exports |
| 04 ParcelTrack | M1 Foundation · M2 API keys & scopes · M3 Shipments, events & keyset pagination · M4 API versioning · M5 Rate limiting · M6 Live tracking with SSE · M7 Outgoing webhooks, retries, DLQ & SSRF · M8 Operations & graceful shutdown | foundation, api-keys, shipments, versioning, rate-limit, sse, webhooks, ssrf |
| 05 DocDrop | M1 Foundation · M2 Direct multipart uploads · M3 Resumable uploads (tus) · M4 Race-free quotas · M5 Streaming & range downloads · M6 Sharing: ReBAC & signed links · M7 Safe file processing · M8 Operations | foundation, direct-uploads, resumable, quotas, downloads, sharing, file-safety |
| 06 GymFlow | M1 Foundation, sessions & CSRF · M2 Staff MFA · M3 Plans & subscriptions · M4 Payment webhooks · M5 Distributed billing cron · M6 Classes & waitlists · M7 QR check-in · M8 Feature flags · M9 Operations | foundation, sessions-csrf, mfa, subscriptions, payment-webhooks, billing-cron, waitlist, check-in, feature-flags |
| 07 HireHub | M1 Modular monolith foundation · M2 OIDC with Keycloak · M3 ABAC for recruiters · M4 Applications & outbox · M5 OpenSearch indexing & sync · M6 Search relevance · M7 Zero-downtime migrations · M8 Operations & error tracking | foundation, oidc, abac, outbox, search-sync, relevance, migration |
| 08 DeskFlow | M1 Tenant-aware foundation · M2 RLS isolation · M3 Tenant SSO · M4 SCIM provisioning · M5 GraphQL with DataLoader · M6 WebSockets · M7 SLA scheduling · M8 Noisy-neighbour protection · M9 Operations | foundation, tenant-isolation, tenant-sso, scim, graphql, websocket, sla, noisy-neighbour |
| 09 LearnLoop | M1 Foundation · M2 Direct video uploads · M3 Processing workflow on RabbitMQ · M4 Retries, DLQ & worker operations · M5 Signed playback & CDN caching · M6 High-volume progress · M7 Race-free coupons · M8 Operations | foundation, video-upload, processing, worker-failures, playback, progress, coupons |
| 10 ParkPulse | M1 Foundation · M2 Ingestion with worker pool · M3 Partitioning & retention · M4 Live occupancy · M5 Reservations & expiry · M6 Context cancellation · M7 Metrics, dashboards & capacity · M8 Graceful shutdown & delivery | foundation, ingest, partitions, occupancy, reservations, cancellation, metrics, shutdown |
| 11 AskDocs | M1 Multi-service foundation on kind · M2 Async ingestion · M3 CDC with Debezium · M4 Hybrid search · M5 Permission-aware search · M6 Relevance evaluation · M7 Tracing with OTel · M8 SLOs & alerts · M9 Load, chaos & DR · M10 IaC & delivery | foundation, ingestion, cdc, hybrid-search, permissions, relevance, tracing, slo, resilience |
| 12 FlashCart | M1 Services & gateway on kind · M2 Atomic reservations · M3 Hot-key protection · M4 Order saga · M5 Kafka outbox & idempotent consumers · M6 Circuit breakers & timeouts · M7 Load shedding & waiting room · M8 Contract testing · M9 Observability & SLOs · M10 Load, chaos, rollouts & IaC | foundation, reservations, hot-key, saga, outbox, circuit-breaker, load-shedding, slo, resilience |
| 13 PayWave | M1 Threat model & foundation · M2 MFA & step-up · M3 Event-sourced ledger · M4 CQRS projections · M5 Reconciliation · M6 mTLS, Vault & network policy · M7 Field-level encryption · M8 Observability & SLOs · M9 Canary deployments · M10 DR, chaos & incidents | foundation, mfa, ledger, projections, reconciliation, mtls, encryption, slo, resilience |
| 14 RideNow | M1 Services on kind & gRPC · M2 Location streaming · M3 Sharded locations · M4 Geospatial matching · M5 Trip lifecycle & Kafka · M6 CAP trade-offs · M7 Autoscaling · M8 Observability & SLOs · M9 Chaos · M10 Incidents, DR & IaC | foundation, locations, sharding, matching, trip-journey, consistency, slo, resilience |

## Per-project report log

### 01 ClinicBook

- **Created:** README, milestones (step-by-step guide), hints, rubric, interview guide, openapi.yaml, acceptance tests with README.
- **Validated:** OpenAPI lint (1 warning: localhost server URL), coverage checker, link checker, typecheck, kit self-test 22/22.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. Steps and library hints in the guide were not tried out in code.


### 02 PantryPal

- **Created:** README, milestones (step-by-step guide), hints, rubric, interview guide, openapi.yaml, acceptance tests with README. `startMockServer` in the kit got an optional fixed port.
- **Validated:** OpenAPI lint (1 warning: localhost server URL), coverage checker, link checker, typecheck, kit self-test 22/22, generated test pictures checked with ffmpeg.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. Steps and library hints in the guide were not tried out in code.


### 03 SplitEasy

- **Created:** README, milestones (step-by-step guide), hints, rubric, interview guide, openapi.yaml, payment-provider.yaml (the provider that the service calls), acceptance tests with README.
- **Validated:** OpenAPI lint of both files (1 warning each: localhost server URL), coverage checker, link checker, typecheck, kit self-test 22/22. CSV parser of the tests compared with Python on 3,000 rows, waiting for the provider port tried with two processes.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. Steps and library hints in the guide were not tried out in code.


### 04 ParcelTrack

- **Created:** README, milestones (step-by-step guide, M1 contains the full Express set-up that 05, 06 and 12 can link to), hints, rubric, interview guide, openapi.yaml (v1 and v2), acceptance tests with README.
- **Changed elsewhere:** COVERAGE.md (SSE replay comes from the event table, not from a 24 h buffer). The metrics tests of 01, 02 and 03 compared IDs as substrings, which fails by chance with short IDs. They now compare whole parts.
- **Validated:** OpenAPI lint (1 warning: localhost server URL), coverage checker, link checker, typecheck, kit self-test 22/22. Library facts in the hints checked against BullMQ 6.9.4, prom-client 15.1.3, undici 8.14.1, Express 5.3.0 and Node 24.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. The guide's steps as a whole were not tried out in code.


### 05 DocDrop

- **Created:** README, milestones (step-by-step guide, M1 links to the set-up in ParcelTrack M1), hints, rubric, interview guide, openapi.yaml, acceptance tests with README.
- **Validated:** OpenAPI lint (3 expected warnings: two localhost server URLs, and one operation that only redirects), coverage checker, link checker, typecheck, kit self-test 22/22. Tests compared with the contract by script (codes, fields, paths, variables). Test pictures and archives read with sharp, yauzl, file-type and Python. Library facts in the hints checked against @aws-sdk 3.1198.0, sharp 0.35.6, piscina 5.4.0, file-type 22.4.0, yauzl 3.4.0, content-disposition 3.1.0, tus-js-client 4.3.1, cors, Express 5.3.0 and Node 24.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. SeaweedFS was not started: what it can do comes from its wiki. The guide's steps as a whole were not tried out in code.

### 06 GymFlow

- **Created:** README, milestones (step-by-step guide, M1 to M9, M1 links to the set-up in ParcelTrack M1), hints, rubric, interview guide, openapi.yaml, payment-provider.yaml, 9 acceptance test files (93 tests) with README.
- **Validated:** OpenAPI lint (one expected warning per file: localhost), coverage checker, link checker, typecheck, kit self-test 22/22. Tests compared with the contract by script (codes, fields, paths, names). The test tools were tried alone: the fake payment provider with every outcome, signed events with a repeated delivery, the authenticator against otpauth 9.6. All test files stop with a clear message without a service. Library facts in the hints checked against express-session 1.19, cors 2.8.6, luxon 3.7, temporal-polyfill 1.0.9, otpauth 9.6, BullMQ 6.9 and Node 24.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. The guide's steps as a whole were not tried out in code.

### 07 HireHub

- **Created:** README, milestones (step-by-step guide, M1 to M8; M1 contains the full NestJS set-up that 08, 09 and 13 can link to), hints, rubric, interview guide, openapi.yaml with the table of rights, 7 acceptance test files (56 tests) with README, relevance data (60 jobs, 18 judged queries).
- **Changed elsewhere:** COVERAGE.md names the fifth module (`notifications`), and says that company SSO for HireHub is checked by hand.
- **Validated:** OpenAPI lint (one expected warning: localhost), coverage checker, link checker, typecheck, kit self-test 22/22. Tests compared with the contract by script (codes, fields, paths, names). All test files stop with a clear message without a service. The relevance target was tried with a small BM25 simulation: simplest search 0.54, tuned 0.97. NestJS 12.7, jose 6.3 and BullMQ 6.9 facts checked with snippets or in their source, Keycloak facts in the source of 26.0 and its docs, OpenSearch facts in the source of its docs.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. Keycloak and OpenSearch were not started, so the helpers that create people and clients in Keycloak are untested. The guide's steps as a whole were not tried out in code.

### 08 DeskFlow

- **Created:** README, milestones (step-by-step guide, M1 to M9, M1 links to the set-up in HireHub M1), hints, rubric, interview guide, openapi.yaml, schema.graphql, 9 acceptance test files with README, `rls-audit.sql`.
- **Validated:** OpenAPI lint (two expected warnings: localhost, and `/live` that answers only `101`), coverage checker, link checker, typecheck, kit self-test 22/22. Tests compared with the contract by script (codes, fields, paths, variables). All test files stop with a clear message without a service. Tried alone with snippets: the audit and the hints about row-level security on PGlite (PostgreSQL 19), the 16 HTML attacks against sanitize-html 2.19, depth and cost of every GraphQL query of the tests, Apollo Server 5.5 error codes and statuses, the raw WebSocket client against `ws`, the table of due dates in M7.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. Keycloak was not started, so the helpers that create realms, clients and people are untested. The guide's steps as a whole were not tried out in code.

### 09 LearnLoop

- **Created:** README, milestones (step-by-step guide, M1 to M8, M1 links to the set-up in HireHub M1), hints, rubric, interview guide, openapi.yaml, asyncapi.yaml (exchange, queues and message, because the tests publish into RabbitMQ), 7 acceptance test files (71 tests) with README, three small test videos.
- **Validated:** OpenAPI lint (one expected warning: localhost), asyncapi.yaml against the 3.0.0 schema, coverage checker, link checker, typecheck, kit self-test 22/22. Tests compared with the contract by script (codes, fields, paths, variables). All test files stop with a clear message without a service. Tried alone with snippets: test videos and padding with FFmpeg 9.1, the FFmpeg command of the hints (same cuts in all three sizes), a cut file (exit code 0, 6.9 of 12 seconds), the playlist parser on real HLS output, the multirange and coupon statements on PGlite. RabbitMQ facts (4.3 and 4.4: delayed retry, delivery time, nack against reject, consumer timeout) read in the source of its docs.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. RabbitMQ, SeaweedFS and nginx were not started, so publishing through the management API and the nginx hints are untested. The guide's steps as a whole were not tried out in code.

### 10 ParkPulse

- **Created:** README, milestones (step-by-step guide, M1 to M8, the first one for Go), hints, rubric, interview guide, openapi.yaml, 8 acceptance test files (64 tests) with README.
- **Changed for all projects:** BASELINE says that the open source nginx does not ask `/readyz`, and how to check the user of an image without a shell. ParkPulse uses HAProxy 3.4 LTS, which has active health checks. COVERAGE: two rows made more exact. No Redis in this project: numbers in memory with NOTIFY.
- **Validated:** OpenAPI lint (one expected warning: localhost), coverage checker, link checker, typecheck. Tests compared with the contract by script (codes, fields, paths, variables). All test files stop with a clear message without a service. SQL for partitions, pruning, newest reading and usage tried on PGlite (Postgres 19). Go facts read in the sources of Gin 1.13.0, pgx 5.14.1, Go 1.27.5 and its release notes.
- **Remaining:** the acceptance tests have never run against a service that implements the contract. There is no Go on this machine, so no line of Go was compiled. The numbers in the tests that depend on speed (at least 5 refused of 100 large batches, at most 120 transactions for 200 batches, p95 under 250 ms) are estimates.

### 11 AskDocs

- **Created:** README, milestones (step-by-step guide, M1 to M10, the first one for Kubernetes), hints, rubric, interview guide, openapi.yaml, 9 acceptance test files (63 tests) with README, and a judged set for relevance (75 documents, 31 questions).
- **Decisions:** documents stay in PostgreSQL (at most 200,000 characters), so there is no object storage. No answers from a language model, only passages. Gateway API with Envoy Gateway, because Ingress NGINX is retired. Rights are checked in the index and again in PostgreSQL, so COVERAGE now says "gone when the answer comes" instead of "within 5 s".
- **Validated:** OpenAPI lint (one expected warning: localhost), coverage checker, link checker, typecheck. Tests compared with the contract by script. All test files stop with a clear message without a service. The targets for relevance were measured with a small BM25 and two real models (nDCG@10: words 0.41, meaning 0.86 and 0.84, first hybrid 0.65 and 0.64, careful hybrid 0.90 and 0.86; recall@10 0.88 and 0.83). Facts about OpenSearch, Debezium, OpenTelemetry, Loki and Kubernetes were read in their documentation.
- **Remaining:** the acceptance tests have never run against a cluster that implements the contract. The BM25 of the measurement is not the one of OpenSearch, so its numbers will differ a little. Times (alarm within 3 minutes, set-up in 15 minutes, a new index in 10 minutes) and the 6 vCPU and 12 GB are estimates.

### 12 FlashCart

- **Created:** README, milestones (step-by-step guide, M1 to M10), hints, rubric, interview guide, openapi.yaml, asyncapi.yaml, payment-provider.yaml, 9 acceptance test files (58 tests) with README. M8 (contract tests) has no acceptance file, as planned.
- **Decisions:** five services with an orchestrated saga. The tests sign tokens of customers themselves (key pair in `helpers.ts`), so thousands of customers cost nothing. The tests play the bank on port 18112. They read and write topics through the HTTP proxy of Redpanda, so ID and trace of a message are in its body and not in headers. COVERAGE: 20,000 per second are questions to the stock module, not HTTP requests.
- **Validated:** OpenAPI lint for both files (localhost warnings only), AsyncAPI schema, coverage checker, link checker, typecheck. Tests compared with the contract by script. All test files stop with a clear message without a service. The fake bank, the signed tokens and the load helper were run on their own. SQL for the epoch and for "one winner" and the calculation of the waiting room were tried (PGlite, Postgres 19). Facts read in the documentation of Redpanda, opossum 10.0.0, @confluentinc/kafka-javascript 1.11.1, Redis and Pact.
- **Remaining:** the acceptance tests have never run against a cluster that implements the contract. The epoch was not tried with real parallel connections, because PGlite has only one. 2,000 orders per second on 6 vCPU, and limits that depend on speed (p95 under 250 to 500 ms, alarm within 3 minutes) are estimates.

### 13 PayWave

- **Created:** README, milestones (step-by-step guide, M1 to M10), hints, rubric, interview guide, openapi.yaml, bank.yaml, 9 acceptance test files (74 tests) with README.
- **Decisions:** four services from one Nest monorepo (api, ledger, projector, reconciler), events in PostgreSQL and no broker. A confirmation belongs to one payment, and the limit counts 24 hours. Nothing personal is in events. The tests have their own passkey, play the bank on port 18113, and call the ledger with certificates. COVERAGE: "one of two parallel writes gives 409" became "the loser reads again and decides again".
- **Validated:** OpenAPI lint for both files (localhost warnings only), coverage checker, link checker, typecheck. Tests compared with the contract by script. All test files stop with a clear message without a service. The passkey was accepted by @simplewebauthn/server 14.2.1, and refused with a wrong challenge, origin, key or counter. The fake bank, the file format and the IBANs were run on their own. Facts read in the documentation of Vault Transit, cert-manager, Argo Rollouts, CloudNativePG, Barman and Node TLS.
- **Remaining:** the acceptance tests have never run against a cluster that implements the contract. The example commands in the acceptance README were not run. The SQL in the hints (order of commits, locks) was not run. 300 payments per second on 6 vCPU, 50,000 lines in 60 s and the RTO of 30 min are estimates.

### 14 RideNow

- **Created:** README, milestones (step-by-step guide, M1 to M10), hints, rubric, interview guide, openapi.yaml, asyncapi.yaml, locations.proto, pricing.proto, 8 acceptance test files (62 tests) with README. M7 is measured with k6 and has no file of its own. M10 has none, because an incident is practised, not tested.
- **Decisions:** five Go services (edge, dispatch, locations, pricing, billing). Positions in four Redis shards with an own hash ring, rides in PostgreSQL. Every test has its own random city, so tests do not share cars. 500 virtual nodes, because 200 broke the promise "at most 25% move" in the worst case. `dispatch.proto` and `billing` are left to the learner.
- **Validated:** OpenAPI lint (two harmless warnings: localhost, and 101 as the only success of the WebSocket route), AsyncAPI schema, `buf lint` and `buf format`, strict coverage, link checker, typecheck. Tests compared with the contract by script. All test files stop with a clear message without a service. Geometry, signed tokens, the hash ring (400 runs with 500 virtual nodes: 20.0% on average, 24.9% at worst) and the SQL for "one driver, one ride" (PGlite) were run on their own.
- **Remaining:** the acceptance tests have never run against a cluster that implements the contract. The WebSocket client of the drivers was never connected to a real server. 5,000 drivers on 6 vCPU, the times of the HPA and all limits that depend on speed are estimates.

## Final validation (phase 4)

- Strict coverage OK: 156 of 156 topics, 14 of 14 projects, all minimums of modules reached.
- Links OK, typecheck OK, all OpenAPI files valid. 1,028 acceptance tests in 14 projects.
- Nothing was committed.
