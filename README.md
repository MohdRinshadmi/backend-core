# Backend Core — From First Principles

A complete, first-principles backend engineering course. Every topic lives in its **own folder** and is taught in full before moving on.

> **Golden rule:** Understand each topic completely before starting the next one.

## How to use this repo

1. Start at **Module 01 → Topic 01 (HTTP)**.
2. Read the topic's `README.md` top to bottom.
3. Do the exercises and the mini-project.
4. Take the quiz, then say **"next"** to unlock the following topic.

Each topic README follows the **same fixed template**:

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
| 09 | [Background Processing](09-background-processing/) | Cron, job queues, BullMQ, retries, scheduling… |
| 10 | [Search & File Handling](10-search-file-handling/) | Uploads, S3, streaming, Elasticsearch… |
| 11 | [DevOps](11-devops/) | Docker, Kubernetes, CI/CD, Terraform… |
| 12 | [Monitoring](12-monitoring/) | Logging, Prometheus, Grafana, ELK, OpenTelemetry… |
| 13 | [Testing](13-testing/) | Unit, integration, e2e, Jest, mocking… |
| 14 | [Production Engineering](14-production-engineering/) | Config, feature flags, deploys, health checks… |
| 15 | [Development Workflow](15-development-workflow/) | Git, PRs, reviews, linting, conventional commits… |
| 16 | [Capstone](16-capstone/) | Production-grade system combining everything |

## Progress tracker

- [ ] **M01** HTTP Fundamentals
  - [ ] 01 HTTP ← **you are here**
  - [ ] 02 HTTPS
  - [ ] 03 HTTP Methods
  - [ ] … (see module index)
- [ ] M02–M16

_Language for all runnable examples: **Node.js + TypeScript** (with plain-HTTP and framework variants where useful)._

## Setup (run the code)

```bash
npm install          # installs typescript, tsx, @types/node (once)
npm run typecheck    # verify all code has zero TS errors
npx tsx <path/to/file.ts>   # run any example, e.g. npx tsx 01-http-fundamentals/01-http/code/server.ts
```

A root `tsconfig.json` covers every topic's `code/` folder, so the editor recognizes Node types (`http`, `net`, `process`, `fetch`) everywhere.
