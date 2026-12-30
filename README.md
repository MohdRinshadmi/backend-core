# Backend Core — From First Principles

A complete, first-principles backend engineering course. Every topic lives in its **own folder** and is taught in full before moving on.

> **Golden rule:** Understand each topic completely before starting the next one.

## How to use this repo

1. Start at **Module 01 → Topic 01 (HTTP)**.
2. Read the topic's `README.md` top to bottom.
3. Do the exercises and the mini-project.
4. Answer the interview questions from memory, then move to the next topic.

In Modules 01 to 15, every topic folder is a study kit:

| File | Use it to |
|------|-----------|
| `README.md` | Learn: analogy, how it works, code, production, mistakes, summary, quiz |
| `code/` | Run it: scripts check their own results |
| `exercises.md`, `solutions.md` | Practise |
| `problems.md` | Go further, without solutions |
| `notes.md`, `cheatsheet.md` | Revise |
| `interview.md` | Prepare, from basic to advanced |
| `resources.md` | Read the original sources |

Module 01 → Topic 01 (HTTP) is the long-form version, with the **full template**:

- What it is · Why it exists · Problem it solves · History
- How it works internally · Step-by-step execution flow
- Real-world analogy · Syntax · Code examples · Production examples
- Company use cases · Advantages · Disadvantages
- Performance · Security · Scalability
- Best practices · Common mistakes · Debugging
- Interview questions (basic → advanced)
- 30+ exercises with solutions · Mini project
- Summary · Revision notes · Cheat sheet · Mind map · Quiz · Assignment · Challenge problems
- Comparison with alternatives · When to use · When NOT to use

## Modules

| # | Module | Topics |
|---|--------|--------|
| 01 | [HTTP Fundamentals](01-http-fundamentals/) | HTTP, HTTPS, methods, lifecycle, status codes, headers, cookies, sessions, caching, ETags, idempotency… |
| 02 | [Authentication & Authorization](02-authentication-authorization/) | AuthN/AuthZ, JWT, OAuth2, OIDC, 2FA, SSO, RBAC/ABAC, hashing… |
| 03 | [API Development](03-api-development/) | REST, GraphQL, WebSockets, SSE, gRPC, OpenAPI, pagination… |
| 04 | [Databases](04-databases/) | SQL/NoSQL, indexing, ACID, CAP, transactions, ORMs, migrations… |
| 05 | [Caching](05-caching/) | Strategies, Redis, Memcached, CDN, invalidation… |
| 06 | [Backend Architecture](06-backend-architecture/) | Monolith, microservices, CQRS, event sourcing, queues, Kafka… |
| 07 | [Performance & Scalability](07-performance-scalability/) | Scaling, load balancing, rate limiting, circuit breakers, event loop… |
| 08 | [Security](08-security/) | CORS, CSRF, XSS, injection, TLS, secrets… |
| 09 | [Background Processing](09-background-processing/) | Job queues, BullMQ, retries, long jobs, cron, fairness, workflows… |
| 10 | [Search & File Handling](10-search-file-handling/) | Uploads, S3, downloads, images, full-text search, Elasticsearch, index sync, relevance… |
| 11 | [DevOps](11-devops/) | Docker, Kubernetes, CI/CD, Terraform… |
| 12 | [Monitoring](12-monitoring/) | Logging, Prometheus, Grafana, ELK, OpenTelemetry… |
| 13 | [Testing](13-testing/) | Strategy, unit tests, mocks and fakes, integration, API, contracts, e2e, test data, property-based, coverage and mutation… |
| 14 | [Production Engineering](14-production-engineering/) | Config, feature flags, startup, blast radius, capacity, disaster recovery, chaos, incidents… |
| 15 | [Development Workflow](15-development-workflow/) | Git internals, branching, rebase and bisect, conventional commits, PRs and reviews, linting, hooks, dependencies… |
| 16 | [Capstone](16-capstone/) | 14 project briefs with contracts, milestones and acceptance tests: booking, payments, search, live tracking, flash sales, ride hailing… |

## Progress tracker

Tick a module when you have finished all of its topics. Each module's own README lists its topics.

- [ ] **M01** [HTTP Fundamentals](01-http-fundamentals/) (17 topics) ← **start here**
- [ ] **M02** [Authentication & Authorization](02-authentication-authorization/) (11 topics)
- [ ] **M03** [API Development](03-api-development/) (10 topics)
- [ ] **M04** [Databases](04-databases/) (11 topics)
- [ ] **M05** [Caching](05-caching/) (8 topics)
- [ ] **M06** [Backend Architecture](06-backend-architecture/) (11 topics)
- [ ] **M07** [Performance & Scalability](07-performance-scalability/) (11 topics)
- [ ] **M08** [Security](08-security/) (12 topics)
- [ ] **M09** [Background Processing](09-background-processing/) (9 topics)
- [ ] **M10** [Search & File Handling](10-search-file-handling/) (10 topics)
- [ ] **M11** [DevOps](11-devops/) (10 topics)
- [ ] **M12** [Monitoring](12-monitoring/) (10 topics)
- [ ] **M13** [Testing](13-testing/) (10 topics)
- [ ] **M14** [Production Engineering](14-production-engineering/) (8 topics)
- [ ] **M15** [Development Workflow](15-development-workflow/) (8 topics)
- [ ] **M16** [Capstone](16-capstone/) (14 projects)

_Language for all runnable examples: **Node.js + TypeScript** (with plain-HTTP and framework variants where useful)._

## Setup (run the code)

```bash
npm install          # installs typescript, tsx, @types/node (once)
npm run typecheck    # verify all code has zero TS errors
npx tsx <path/to/file.ts>   # run any example, e.g. npx tsx 01-http-fundamentals/01-http/code/server.ts
```

A root `tsconfig.json` covers every topic's `code/` folder, so the editor recognizes Node types (`http`, `net`, `process`, `fetch`) everywhere.
