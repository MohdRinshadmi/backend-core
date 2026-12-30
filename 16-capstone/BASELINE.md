# Capstone Engineering Baseline

> Every capstone project must meet everything on this page. A project brief adds to the baseline. It never removes from it.

The [rubric](README.md#files-in-each-project-folder) of every project assumes this baseline for the **Production-ready** level. Each requirement below says what "done" means and how someone else can check it in a few minutes.

## Contents

1. [Versions](#1-versions)
2. [Shared API conventions](#2-shared-api-conventions)
3. [Code quality and workflow](#3-code-quality-and-workflow)
4. [API engineering](#4-api-engineering)
5. [Database engineering](#5-database-engineering)
6. [Security](#6-security)
7. [Reliability](#7-reliability)
8. [Observability](#8-observability)
9. [Testing](#9-testing)
10. [Delivery](#10-delivery)
11. [Advanced projects only](#11-advanced-projects-only)
12. [Measuring performance targets](#12-measuring-performance-targets)
13. [Suggested repository layout](#13-suggested-repository-layout)

---

## 1. Versions

These versions were read from the package registries, the Go module proxy, the GitHub releases API and endoflife.date on **2026-12-29**. Treat them as the starting point, not a permanent pin. Look again before you begin, commit your lockfile, and let Renovate or Dependabot keep you current.

### Runtimes

| Runtime | Use | Why |
|---------|-----|-----|
| Node.js | **26 LTS** (26.15.1) | Active LTS since 2026-10-28. Node 24 is in maintenance until 2028-04-30. The acceptance tests themselves run on Node 22.18+ |
| Python | **3.15** (3.15.3), minimum 3.13 | Current stable. `pydantic-core`, `asyncpg` and `torch` publish `cp315` wheels. If a dependency you need does not, use 3.14 |
| Go | **1.27** (1.27.5) | Current stable. 1.26 is still supported |

### FastAPI projects (01, 02, 03, 11)

| Package | Version | Note |
|---------|---------|------|
| uv | 0.14.0 | Project and lockfile manager (`uv.lock`) |
| fastapi | 0.170.1 | |
| pydantic | 2.14.4 | Use `pydantic-settings` for configuration |
| sqlalchemy | 2.1.10 | Async engine with `asyncpg` 0.32.0 |
| alembic | 1.20.1 | |
| uvicorn | 0.58.0 | |
| pytest / pytest-asyncio | 9.2.0 / 1.5.0 | |
| httpx | 0.29.0 | In-process API tests and outgoing calls |
| hypothesis | 6.179.0 | Property-based tests |
| ruff | 0.17.8 | Lint and format |
| mypy | 2.5.0 | `--strict` |
| argon2-cffi | 25.1.0 | Password hashing |
| pyjwt | 2.15.1 | |
| testcontainers | 4.16.0 | |
| structlog | 26.1.0 | JSON logs |
| pillow | 13.0.0 | Project 02 |
| boto3 | 1.45.9 | S3 API |
| opentelemetry-sdk | 1.46.2 | |
| sentence-transformers | 6.3.0 | Project 11, local embedding model |

### Express projects (04, 05, 06, 12)

| Package | Version | Note |
|---------|---------|------|
| express | 5.3.0 | Express 5 forwards rejected promises to the error handler |
| typescript | **6.0.3** | The latest is 7.1.2, but `typescript-eslint` 8.79.0 declares `typescript >=4.8.4 <6.1.0`. Stay on 6.0 until it supports 7 |
| zod | 4.6.7 | |
| drizzle-orm / prisma | 0.45.4 / 8.0.1 | Choose one. Prisma 8 needs Node `^22.18 \|\| ^24.11 \|\| >=26` |
| vitest or `node:test` | 5.1.2 / built in | |
| supertest | 7.3.2 | |
| eslint / typescript-eslint | 10.17.0 / 8.79.0 | Type-aware rules |
| bullmq | 6.9.4 | |
| pino | 10.4.0 | JSON logs |
| prom-client | 15.1.3 | |
| opossum | 10.0.0 | Circuit breaker, project 12 |
| @confluentinc/kafka-javascript | 1.11.1 | `kafkajs` was last published on 2023-02-27, so do not start new work on it |
| @pact-foundation/pact | 17.1.6 | Project 12 |
| @opentelemetry/sdk-node | 0.303.0 | |

### NestJS projects (07, 08, 09, 13)

| Package | Version | Note |
|---------|---------|------|
| @nestjs/core, @nestjs/common | 12.7.6 | `@nestjs/platform-express` uses Express 5.3.0 |
| @nestjs/cli | 12.1.0 | |
| @nestjs/swagger | 12.2.0 | Generate the spec, then diff it against `openapi.yaml` |
| @nestjs/graphql | 14.3.0 | Project 08 |
| prisma / typeorm | 8.0.1 / 1.1.4 | Choose one |
| bullmq | 6.9.4 | |
| amqplib | 2.4.5 | RabbitMQ, project 09 |
| jest or vitest | 30.5.2 / 5.1.2 | |
| typescript | 6.0.3 | Same reason as above |

### Go Gin projects (10, 14)

| Module or tool | Version |
|----------------|---------|
| github.com/gin-gonic/gin | v1.13.0 |
| github.com/jackc/pgx/v5 | v5.14.1 |
| sqlc | v1.32.0 |
| github.com/golang-migrate/migrate/v4 | v4.20.1 |
| github.com/testcontainers/testcontainers-go | v0.45.0 |
| golangci-lint | v2.16.0 |
| github.com/prometheus/client_golang | v1.25.0 |
| github.com/redis/go-redis/v9 | v9.24.1 |
| google.golang.org/grpc | v1.86.0 |
| github.com/coder/websocket | v1.8.17 |
| github.com/twmb/franz-go | v1.22.5 |
| go.opentelemetry.io/otel | v1.48.0 |

### Infrastructure (Docker images and tools)

| Component | Version | Note |
|-----------|---------|------|
| PostgreSQL | **18** (18.7) | 19.0 is out, but check that pgvector and Debezium support it before you switch |
| pgvector | 1.0.0 | Project 11 |
| Redis | 8.12 (8.12.2) | |
| S3-compatible storage | SeaweedFS 4.59 | **MinIO's GitHub repository is archived** (checked 2026-12-29), and its last release is `RELEASE.2025-10-15T17-29-55Z`. Use SeaweedFS by default. Code must use only the S3 API, so any S3-compatible store works |
| Kafka API | Redpanda v26.2.2 | Kafka-compatible, single container, no ZooKeeper |
| RabbitMQ | 4.4.2 | Project 09 |
| OpenSearch | 3.10.1 | The 2.19.x line is still maintained |
| Debezium | 3.8.0.Final | Project 11 |
| Keycloak | 26.8.4 | OpenID Connect and SCIM test identities |
| Mailpit | v1.35.1 | Catches email. API: `GET /api/v1/search?query=` |
| Prometheus / Grafana | v3.17.0 / v13.4.1 | |
| Loki / Tempo | v3.7.11 / v3.1.2 | |
| OpenTelemetry Collector | v0.167.0 | |
| Vault | v2.2.3 | Project 13 |
| kind | v0.33.0 | Default node image `kindest/node:v1.37.0` |
| Helm | v4.3.3 | |
| Terraform | 1.17.3 | Local state, no cloud account |
| k6 | v2.4.0 | Load tests |
| Chaos Mesh | v2.8.10 | Advanced projects |
| Error tracking | GlitchTip (self-hosted, Sentry-compatible SDKs) | Version not checked here. Pin it when you add it |

---

## 2. Shared API conventions

The acceptance tests rely on these rules, so they are the same on every stack. A project's `openapi.yaml` may add to them but never contradicts them.

| Topic | Rule |
|-------|------|
| JSON names | `snake_case` for every field, in requests and responses |
| Time | RFC 3339 in UTC with `Z`, for example `2027-03-01T08:30:00Z`. A local wall-clock time is sent only together with an IANA time zone name such as `Europe/Berlin` |
| Money | Integer minor units and an ISO 4217 code: `{"amount_minor": 1250, "currency": "EUR"}`. Never floats |
| IDs | Opaque strings. Clients must not parse them |
| Request ID | `X-Request-Id` is accepted if it is 1–128 characters of `[A-Za-z0-9._-]`, otherwise a new one is generated. It is always echoed in the response, written in every log line, and included in every problem body as `request_id` |
| Errors | RFC 9457, `Content-Type: application/problem+json`. Fields: `type`, `title`, `status`, `detail`, `instance`, `code` (stable, machine-readable), `request_id`. Validation errors (`422`) add `errors: [{ "path", "code", "message" }]` listing **every** invalid field. Never stack traces, SQL or host names |
| Status codes | `400` malformed syntax, `401` missing or invalid credentials (with `WWW-Authenticate`), `403` authenticated but not allowed, `404` not found **or** not visible to the caller, `409` conflict with current state, `412` failed precondition, `413` body too large, `415` wrong media type, `422` validation, `428` precondition required, `429` rate limited, `503` overloaded or not ready. `429` and `503` carry `Retry-After` in seconds |
| Pagination | Cursor based: `?limit=20&cursor=<opaque>`. Response: `{"data": [...], "next_cursor": "..." \| null}`. Default `limit` 20, maximum 100, a larger value gives `422`. Cursors are opaque and tamper-checked (`422` if invalid) |
| Filtering and sorting | Allow-listed fields only. Unknown fields give `422` with code `unsupported_filter` or `unsupported_sort` |
| Idempotency | Retriable `POST` endpoints accept `Idempotency-Key` (1–255 printable characters), following the IETF `draft-ietf-httpapi-idempotency-key-header` draft. Keys are scoped to the caller and kept for 24 h. The same key with the same body returns the stored status and body, plus `Idempotent-Replayed: true`. The same key with a different body gives `422` with code `idempotency_key_reused`. A key whose first request is still running gives `409` with code `idempotency_request_in_progress` |
| Authentication | Users: `Authorization: Bearer <access token>`. Services and devices: `X-Api-Key: <key>`. Browser apps (project 06): session cookie plus CSRF token |
| WebSocket authentication | Browsers cannot set headers on a WebSocket. `POST /ws-tickets` (authenticated) returns `{"ticket": "..."}`. The ticket can be used once, within 30 s, as `?ticket=` on the upgrade request. If it is invalid, the server refuses the upgrade with `401` or closes with code `4401` |
| Webhooks | [Standard Webhooks v1](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md), in both directions. Headers `webhook-id`, `webhook-timestamp` (Unix seconds), `webhook-signature: v1,<base64 HMAC-SHA256>`. The signed content is `<id>.<timestamp>.<raw body>`. Secrets look like `whsec_<base64>`. Reject timestamps more than 5 min away from now, and process each `webhook-id` once |
| Deprecation | `Deprecation: @<unix seconds>` (RFC 9745), `Sunset: <HTTP date>` (RFC 8594), `Link: <docs>; rel="deprecation"` |
| Health | `GET /healthz` returns `200 {"status":"ok"}` while the process can serve, with no dependency checks. `GET /readyz` returns `200` when dependencies are reachable, and `503` when they are not or when the service is shutting down. `GET /version` returns `{"version": "...", "revision": "<git commit>"}` |
| Metrics | `GET /metrics` in Prometheus text format, on the main port or on a separate port given as `METRICS_URL` |
| Security headers | Every response: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` for JSON. `Strict-Transport-Security` whenever the service is served over HTTPS. No `X-Powered-By`, and no version in `Server` |
| CORS | Origins from configuration only. Never `*` together with credentials. Send `Vary: Origin` |
| Test mode | `APP_ENV=test` may only shorten durations (token lifetimes, hold times, retry delays) through documented variables. It never adds endpoints that bypass rules |

---

## 3. Code quality and workflow

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Trunk-based development | Short-lived branches (≤ 2 days), merged to `main` behind flags if unfinished | Branch ages in the PR list |
| Conventional Commits | Every commit on `main` follows the spec. commitlint runs in CI | `git log --oneline` and the CI job |
| Small pull requests | Most PRs change under 400 lines, each with a description and test evidence | PR list |
| CODEOWNERS | `.github/CODEOWNERS` assigns owners per area, and branch protection requires a review | The file and repository settings |
| Strict typing | mypy `--strict`, TypeScript `strict` plus `noUncheckedIndexedAccess`, Go `go vet` | CI job fails on any error |
| Linting | Ruff, typescript-eslint (type-aware), golangci-lint (including `errcheck`, `gosec`, `contextcheck`). Zero warnings | CI job |
| Pre-commit checks | pre-commit, lefthook or Husky runs format, lint and secret scanning on staged files in under 5 s. CI repeats every check | `.pre-commit-config.yaml` or `lefthook.yml` |
| Lockfiles | `uv.lock`, `package-lock.json` / `pnpm-lock.yaml`, `go.sum` committed. CI installs from the lockfile only (`uv sync --locked`, `npm ci`) | CI logs |
| Dependency updates | `renovate.json` or `.github/dependabot.yml`, with grouped minor updates | The file and open bot PRs |
| ADRs | At least two meaningful ADRs in `docs/adr/` (context, decision, alternatives, consequences). Projects name ADRs they expect | `docs/adr/` |

## 4. API engineering

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| OpenAPI contract | The project's `openapi.yaml` (OpenAPI 3.1) is the contract. Code-generated specs are diffed against it in CI | `npx --yes @redocly/cli@2.99.0 lint openapi.yaml` and the diff job |
| Problem details | All errors follow [§2](#2-shared-api-conventions) | `foundation.test.ts` |
| Validation at the boundary | Every input (body, query, headers, path, files, webhook payloads, responses from partners) is parsed into a typed value once. Unknown fields are rejected. Limits on body size, string length, array length and nesting | Acceptance validation cases |
| Pagination | As in [§2](#2-shared-api-conventions), on every list endpoint | Acceptance pagination cases |
| Idempotency | Every `POST` that a client may retry (payments, bookings, orders) honours `Idempotency-Key` | Acceptance idempotency cases |
| Documented auth | Every operation in `openapi.yaml` lists its security scheme and the roles or permissions it needs | Spec review |

## 5. Database engineering

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Migrations | Version-controlled (Alembic, Drizzle/Prisma/TypeORM migrations, golang-migrate). Applied by a separate command or job, never by every replica at startup | `migrations/` folder and the deploy steps |
| Indexes with evidence | Each index exists for a named query. `EXPLAIN (ANALYZE, BUFFERS)` before and after, on the seeded data, in `docs/explain/` | `docs/explain/` |
| Connection pools | Pool size, timeouts and statement timeout set on purpose, with the calculation written down (`replicas × pool ≤ max_connections − reserve`) | Configuration and ADR |
| Constraints | Uniqueness and integrity enforced by the database (unique, foreign key, check, exclusion), not only by code | Schema |
| Seed data | A reproducible seed script (fixed random seed) with realistic values. At least 100,000 rows in the tables that the performance targets are about | `make seed` (or similar) and a count query |

## 6. Security

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Threat model | One page in `docs/threat-model.md`: data-flow diagram, trust boundaries, top threats (STRIDE), each linked to a control and a test | The file |
| Password hashing | Argon2id (preferred) or bcrypt with cost ≥ 12. Parameters in an ADR. Rehash on login when parameters change | Code review, `auth` tests |
| No committed secrets | `.env` in `.gitignore`, `.env.example` with fake values, gitleaks in pre-commit and CI | CI job |
| Security headers | As in [§2](#2-shared-api-conventions) | `foundation.test.ts` |
| CORS | As in [§2](#2-shared-api-conventions) | Acceptance CORS cases where the project has a browser client |
| Dependency scanning | `pip-audit`, `npm audit --audit-level=high` or `govulncheck`, plus an image scan (Trivy). High findings fail CI | CI job |
| Access-control tests | A permission matrix (role × endpoint, tenant × resource) tested automatically, both allowed and denied | `access-control`-style acceptance file |

## 7. Reliability

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Timeouts | Every outgoing call (database, Redis, HTTP, queue) has a connect timeout and a total timeout from configuration | Configuration review, slow-dependency tests |
| Retries | Only for idempotent operations. Exponential backoff with full jitter, a maximum number of attempts, and a total time budget | Code review, acceptance retry cases |
| Graceful shutdown | On SIGTERM: `/readyz` turns `503`, no new work is accepted, in-flight requests and jobs finish (or are requeued) within 25 s, then connections close. The open source version of nginx does not ask `/readyz`: take the instance out of its list first, or use a proxy with active health checks | Shutdown test or `docker stop` timing |
| Health and readiness | `/healthz` and `/readyz` as in [§2](#2-shared-api-conventions) | `foundation.test.ts` |
| Configuration validation | All configuration is parsed and validated at startup. A missing or invalid value stops the process within 2 s with a clear message and a non-zero exit code | `foundation.test.ts` with `APP_START_CMD` |

## 8. Observability

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Structured logs | One JSON object per line with `timestamp`, `level`, `message`, `request_id`, `trace_id` (when tracing is on), route, status and duration | `LOGS_CMD` output |
| Correlation | Request ID from [§2](#2-shared-api-conventions), passed to jobs and to outgoing calls | Logs of a request that enqueues a job |
| No sensitive data | Passwords, tokens, API keys, card numbers and personal identifiers are never logged. Redaction is tested | Log-redaction case in `foundation.test.ts` |
| RED metrics | Request rate, errors and duration (histogram) per route **template** and status class, plus domain metrics named in the brief. Label cardinality bounded | `/metrics` |
| Dashboard | At least one Grafana dashboard provisioned from JSON in the repo | `grafana/` folder and a screenshot |
| Error tracking | Unhandled errors reported (GlitchTip or Sentry-compatible) with release, environment and request ID | One captured test event |

## 9. Testing

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Unit tests | Domain logic tested without I/O, in under 30 s | CI timing |
| Integration tests | Real PostgreSQL (and Redis or a broker when used), started with Testcontainers or CI service containers. No database mocks | Test code |
| API tests | Your own in-process API tests (httpx, Supertest, `httptest`), plus the shared acceptance suite against the running service | CI jobs |
| Factories | Reusable test-data builders. No shared fixtures that tests change | Test helpers |
| Independent and parallel | Each test creates its own data (unique users, tenants, IDs). The suite passes in parallel and in random order | Run twice with parallelism on |

## 10. Delivery

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Multi-stage Dockerfile | Build stage and a small runtime stage, non-root user, no build tools or secrets in the final image | `docker history`, `docker run --rm <image> id -u` is not `0`. For an image without a shell: `docker image inspect --format '{{.Config.User}}' <image>` |
| Compose environment | `docker compose up --wait` starts the service and only the infrastructure it needs, with healthchecks | One command from a fresh clone |
| CI | GitHub Actions runs lint, type check, unit and integration tests, image build, and the acceptance suite against Compose | `.github/workflows/` |
| CI time | Under 10 minutes wall-clock for the whole pipeline on GitHub-hosted `ubuntu-latest`. Write down the runner size reported in the job log next to the timing | Workflow run summary |

## 11. Advanced projects only

Projects 11 to 14 must also have:

| Requirement | Done means | How to check |
|-------------|------------|--------------|
| Kubernetes manifests or Helm charts | One command deploys everything to a local kind cluster | `make deploy` (or similar) on a fresh cluster |
| Probes | Liveness, readiness and, where startup is slow, startup probes, each with a reason for its timings | Manifests |
| Requests and limits | CPU and memory requests and limits for every container, based on measured usage | Manifests and `docs/perf/` |
| Horizontal Pod Autoscaler | At least one HPA that scales under load and back. Scaling observed and recorded | `kubectl get hpa -w` output in `docs/perf/` |
| Terraform | At least one infrastructure component managed by Terraform with local state (for example the kind cluster, Redpanda topics or Keycloak realms) | `terraform plan` shows no changes after apply |
| Distributed tracing | W3C trace context across every service and message hop, exported through an OpenTelemetry Collector to Tempo | One trace with all services |
| SLOs and burn-rate alerts | SLOs per user journey, with multi-window, multi-burn-rate alert rules in Prometheus | Rules file, `slo.test.ts` |
| Load test results | k6 scripts and results (p50/p95/p99, throughput, error rate, machine) in `docs/perf/` | The files |
| Chaos experiment | At least one experiment with a hypothesis, steady state, blast radius and abort condition, run with Chaos Mesh | Experiment manifest and report |
| Disaster-recovery drill | A restore or failover actually performed, with RPO and RTO measured against targets | Report in `docs/dr/` |
| Incident runbook | Runbooks for the top alerts, plus one game-day incident with a timeline and a blameless postmortem | `docs/runbooks/`, `docs/incidents/` |

## 12. Measuring performance targets

A number without a test setup is not a target. Every performance target in a brief refers to this setup unless the brief says otherwise:

| Item | Value |
|------|-------|
| Machine | Docker (or kind) with **4 vCPU and 8 GB RAM** allocated. Record the CPU model |
| Data | The seed script's data set, at the size stated in the brief |
| Load | k6 from the same machine, with the script in the repo. Warm-up of 1 min, measurement of 5 min unless stated |
| Reported | p50, p95, p99, throughput, error rate, and resource usage of the service, in `docs/perf/` |
| Acceptance tests | Run a short smoke version of the same check (a few seconds). They prove the behaviour, while k6 proves the numbers |

If your machine is smaller, scale the load down in proportion and say so in `docs/perf/`.

## 13. Suggested repository layout

Your implementation lives in your own repository. This layout is a suggestion that makes review easy:

```text
.github/
  workflows/ci.yml
  CODEOWNERS
  pull_request_template.md
docs/
  adr/0001-….md
  threat-model.md
  explain/          # EXPLAIN ANALYZE before/after
  perf/             # k6 scripts, results, capacity notes
  runbooks/
  dr/ incidents/    # advanced projects
src/ (or app/, cmd/, internal/)
migrations/
tests/
compose.yaml
Dockerfile
renovate.json
.env.example
```

---

← [Capstone overview](README.md)
