# Module 16 — Capstone

Fourteen real backend systems to design, build, test, secure, deploy and debug on your own. Each one puts a few hard problems from Modules 01 to 15 into an everyday product, where they cannot be skipped: fifty patients want the same appointment slot, a payment provider sends the same webhook three times, and a flash sale has 1,000 phones and 50,000 buyers.

**Before you start:** Modules 01 to 15. You do not need all of them for every project. Each project lists the topics it uses, and [COVERAGE.md](COVERAGE.md) maps every topic to the projects and milestones that apply it.

**By the end you can:** turn a written brief into a working service, keep it correct under concurrency and failure, prove it with tests that do not depend on your framework, run it in containers (and on Kubernetes for the advanced projects), observe it in production, and explain every decision in a technical interview.

## How it works

Each project is a **brief**: the problem, the contract and the checks, but not the code. You choose the design inside the contract and write the implementation yourself.

| Mode | What you get | Default |
|------|--------------|---------|
| `briefs` | Specification, architecture, API contract, milestones, black-box acceptance tests, hints, rubric, interview guide | yes |
| `briefs+reference` | The same, plus a reference implementation that passes the acceptance tests | only on request |

Every project must meet the [engineering baseline](BASELINE.md): typing, linting, migrations, security headers, structured logs, metrics, CI and so on. The baseline is the same for all fourteen, so the project briefs only describe what is special about each one.

### Files in each project folder

| File | Use it to |
|------|-----------|
| `README.md` | Understand the product: scenario, scope, requirements, targets, architecture, data model, setup |
| `openapi.yaml` | Read the contract. Your service must match it |
| `milestones.md` | Build it in 6 to 10 steps, each with acceptance criteria and a command that checks it |
| `hints.md` | Get unstuck without reading a solution |
| `rubric.md` | Grade yourself: Works, Production-ready, Excellent |
| `interview.md` | Practise explaining and defending the project |
| `acceptance/` | Run the black-box tests against your running service |

Some projects add `.proto` files or a GraphQL schema where the architecture needs them.

### Levels

| Level | Shape | Runs on |
|-------|-------|---------|
| Intermediate (01–10) | One service plus workers, PostgreSQL, and only the infrastructure it needs | Docker Compose |
| Advanced (11–14) | Several services, a message log, tracing, SLOs, chaos and disaster-recovery drills, Terraform | A local kind cluster |

No project needs a paid cloud account.

## Projects

| # | Project | Stack | Level | Everyday scenario | Core engineering challenges |
|---|---------|-------|-------|-------------------|-----------------------------|
| 01 | [ClinicBook](01-clinicbook-fastapi/) | FastAPI | Intermediate | Patients book doctor appointments online | Concurrent booking, isolation, time zones, reminders, idempotency, RBAC, JWT with refresh rotation |
| 02 | [PantryPal](02-pantrypal-fastapi/) | FastAPI | Intermediate | Home cooks save recipes with photos and search them | Safe image uploads, object storage, image processing, full-text and typo-tolerant search, Redis and HTTP caching, SSRF |
| 03 | [SplitEasy](03-spliteasy-fastapi/) | FastAPI | Intermediate | Flatmates split bills and settle up | Double-entry ledger, exact money, property-based tests, payment idempotency, signed webhooks, exports, audit log |
| 04 | [ParcelTrack](04-parceltrack-express/) | Express + TS | Intermediate | Shops and customers follow parcels | API keys, rate limits, versioning, SSE, signed webhooks with retries and dead letters, SSRF, keyset pagination |
| 05 | [DocDrop](05-docdrop-express/) | Express + TS | Intermediate | Families and small teams share large files | Resumable uploads, presigned URLs, streaming downloads, quotas, signed links, ReBAC, safe file processing |
| 06 | [GymFlow](06-gymflow-express/) | Express + TS | Intermediate | Members pay monthly, book classes and check in | Subscriptions, payment webhooks, distributed cron, waitlists, QR check-in, feature flags, CSRF |
| 07 | [HireHub](07-hirehub-nestjs/) | NestJS | Intermediate | Candidates search jobs, recruiters review applications | OpenSearch, relevance, transactional outbox, OpenID Connect, ABAC, modular monolith, zero-downtime migrations |
| 08 | [DeskFlow](08-deskflow-nestjs/) | NestJS | Intermediate | Companies run their customer help desk | Multi-tenancy, PostgreSQL RLS, tenant SSO, SCIM, GraphQL with DataLoader, WebSockets, SLA timers |
| 09 | [LearnLoop](09-learnloop-nestjs/) | NestJS | Intermediate | Instructors upload courses, learners watch videos | Video workflows with FFmpeg, RabbitMQ, retries, signed playback, high-volume progress, race-free coupons |
| 10 | [ParkPulse](10-parkpulse-gin/) | Go Gin | Intermediate | Drivers find and reserve parking spots | Telemetry ingestion, partitioning, worker pools, reservation expiry, Prometheus, graceful shutdown |
| 11 | [AskDocs](11-askdocs-fastapi/) | FastAPI | Advanced | Employees search the company's documents | Hybrid search, embeddings, relevance evaluation, Debezium CDC, permission-aware search, OpenTelemetry, SLOs |
| 12 | [FlashCart](12-flashcart-express/) | Express + TS | Advanced | A shop sells limited stock in a flash sale | Microservices, atomic reservations, hot keys, sagas, Kafka outbox, circuit breakers, load shedding, contract tests |
| 13 | [PayWave](13-paywave-nestjs/) | NestJS | Advanced | People send money and pay shops from a wallet | Event sourcing, CQRS, reconciliation, mTLS, MFA, field-level encryption, Vault, DR, canary releases |
| 14 | [RideNow](14-ridenow-gin/) | Go Gin | Advanced | Riders request cars, drivers stream their location | WebSockets, geospatial matching, consistent hashing, gRPC, Kafka, CAP trade-offs, autoscaling, chaos, incidents |

There are four projects each for FastAPI, Express and NestJS, and two for Go Gin.

### Which project first?

- **One per stack you want to learn.** For example 01 (FastAPI), 04 (Express), 07 (NestJS), 10 (Go).
- **Start with the intermediate project closest to your work.** It should be hard because of the problem, not because of the language.
- **Do an advanced project last.** Each one assumes you have built at least two intermediate projects, ideally on the same stack.

## Acceptance tests

The tests in `acceptance/` talk to your running service only through its public contract: HTTP, WebSockets, SSE, webhooks, and the documented APIs of tools such as Mailpit. They never import your code or read your database. The same suite must pass against a correct implementation in any of the four stacks.

They are written in TypeScript and use only Node's built-in modules and `fetch`. Node 22.18 or newer, and one `npm install` at the repo root, are enough. Run from the repo root:

```bash
# Start your service first, then:
BASE_URL=http://localhost:8000 npx tsx --test "16-capstone/01-clinicbook-fastapi/acceptance/*.test.ts"
```

Each project's `acceptance/README.md` lists its environment variables, how to start the service in test mode, and what each file checks. These variables are shared by all projects:

| Variable | Meaning | Default |
|----------|---------|---------|
| `BASE_URL` | Where your service listens | `http://localhost:8080` |
| `METRICS_URL` | Prometheus endpoint, if not `BASE_URL/metrics` | `BASE_URL/metrics` |
| `RECEIVER_HOST` | Host name your service uses to reach the test's webhook receiver (`host.docker.internal` when the service runs in Docker) | `127.0.0.1` |
| `MAILPIT_URL` | Mailpit API, for projects that send email | `http://localhost:8025` |
| `LOGS_CMD` | A command that prints your service's recent logs, for log-redaction checks. Skipped if unset | none |
| `APP_START_CMD` | A command that starts your service, for configuration checks. Skipped if unset | none |
| `TEST_TIMEOUT_MS` | Upper limit for one request | `10000` |

A test that needs an optional variable reports itself as skipped and says why. It never passes silently.

## Tools

| File | Run it to |
|------|-----------|
| [tools/check-coverage.ts](tools/check-coverage.ts) | Check that every topic folder in Modules 01–15 is mapped in [COVERAGE.md](COVERAGE.md), and that each mapping points at a real milestone and test |
| [tools/check-links.ts](tools/check-links.ts) | Check every relative link and heading anchor in the capstone's Markdown files |
| [tools/acceptance-kit.ts](tools/acceptance-kit.ts) | Shared helpers for the acceptance tests: requests, problem details, bursts, SSE, WebSockets, webhooks, JWT and TOTP, Mailpit, metrics |
| [tools/acceptance-kit.test.ts](tools/acceptance-kit.test.ts) | Test the helpers themselves against small local servers |

```bash
npx tsx 16-capstone/tools/check-coverage.ts            # add --strict once all projects exist
npx tsx 16-capstone/tools/check-links.ts               # defaults to 16-capstone/
npx tsx --test 16-capstone/tools/acceptance-kit.test.ts
npm run typecheck                                      # type-checks the tools and every acceptance suite
```

## Files in this module

| File | Purpose |
|------|---------|
| **README.md** (this) | Overview and project list |
| [BASELINE.md](BASELINE.md) | Requirements every project must meet, shared API conventions, verified versions |
| [COVERAGE.md](COVERAGE.md) | Every topic of Modules 01–15 mapped to projects, milestones and evidence |
| [tools/](tools/) | Coverage checker, link checker, acceptance-test kit |

← [Course index](../README.md)
