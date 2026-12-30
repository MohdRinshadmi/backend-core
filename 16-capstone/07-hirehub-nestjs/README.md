# Project 07 — HireHub

> A search that finds nothing useful is worse than none. A search that shows a job from yesterday, which is already gone, is worse still.

**Stack:** NestJS 12, TypeScript, PostgreSQL, Redis, OpenSearch, Keycloak · **Level:** Intermediate · **Milestones:** 8

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract, with the complete table of rights |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished service, and the [relevance data](acceptance/relevance/) |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

HireHub is a job board. Candidates search for jobs and apply. Companies write jobs, read applications and decide. A back office adds new companies.

Three things make it hard. The search lives in a second database that must follow the first one, always. The rights depend on who you are, where you work and what you look at. And the most important table has to change its shape while everybody uses it.

You build it as a **modular monolith**: one program that is deployed as one piece, but whose parts could be separated, because each has its own tables and a small front door.

## 2. A day with HireHub

- Somebody types "js developer" on a phone. The jobs say "JavaScript Engineer".
- Somebody else types "acountant" and "cafe". Nobody types accents, and many make mistakes.
- A company closes a job at 10:00:00. At 10:00:05, nobody should find it any more, even if the events arrive in the wrong order.
- A recruiter of the sales department opens the link to an application for the engineering department.
- A recruiter applies for a job in their own company, and then opens the list of applications.
- An employee leaves. A year later, a new colleague gets the same email address.
- The search server is down for an hour. People can still apply.
- The law now asks for salary *ranges*. The table has a million jobs with *one* number, and 50 requests arrive every second.

## 3. Who uses it

| User | Signs in with | Can |
|------|---------------|-----|
| Anybody | nothing | Search and read jobs |
| Candidate | Keycloak | Apply, follow their applications, withdraw |
| Recruiter | Keycloak, or the login of their company | Write jobs and decide, in their departments |
| Viewer, for example a team lead | the same | Read jobs and applications, in their departments |
| Company admin | the same | Everything in their company, and its members |
| Back office | Client credentials, a program | Add companies |

## 4. Real-world analogy

**A public library.**

The books stand on the shelves, and they are the truth (**PostgreSQL**). To find one, you use the card catalogue, a second copy with only what you need for searching (**OpenSearch**). When a book is thrown away, somebody must remove its card. So the library keeps a list on the desk: "book 812 has changed". The list is written in the same minute as the change itself (**outbox**), and a colleague works through it (**relay**). If they lose their place, they do a few again. Checking a card twice does no harm (**idempotent consumer**).

At the entrance, you show the identity card of your city. The library did not make it, but it can check the hologram (**OpenID Connect**). The card says who you are. Whether you may enter the archive is written in the library's own book (**ABAC**).

And when the shelf numbers are changed, both numbers are on every book for a while. Nobody closes the library for it (**expand and contract**).

## 5. Scope

- Sign-in with Keycloak, for people and for programs
- Companies, members, roles and departments
- Jobs from draft to closed
- Applications with a fixed way from "submitted" to a decision
- Notifications and emails that no crash can lose
- Search with filters, facets, short forms, accents and typing mistakes
- A measurement of how good the search is
- A change of the database under load
- Modules with boundaries that a tool checks

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Passwords, registration, password reset | This is why you use Keycloak |
| A web app | The API is enough. A small script shows the login flow |
| Uploading a CV | Practised in [DocDrop](../05-docdrop-express/) |
| Rate limits | Practised in [ParcelTrack](../04-parceltrack-express/). In production, the search needs them first |
| Search by meaning, with vectors | Comes in project 11 |
| Suggestions while typing | A good extension, after you have the target for relevance |
| Deleting personal data after some months | The law of most countries asks for it. Write it into your threat model, and plan the job |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | A person is known by issuer and subject. An email address never gives access to an account |
| F2 | Only access tokens of the right issuer, for this API, with a valid signature count. A new key works without a restart |
| F3 | Rights follow the table in [openapi.yaml](openapi.yaml). A change is valid from the next request |
| F4 | Nobody decides about their own application. A company always has an admin |
| F5 | One application for each person and job. Decisions follow a fixed way, and each step has one winner |
| F6 | Each change of an application gives exactly one notification and at least one email, also after a crash |
| F7 | A change of a job is in the search within 5 s. An old event never overwrites a newer state |
| F8 | The index can be built anew while people search. No search fails, and no change is lost |
| F9 | Search understands accents, plurals, usual short forms and one wrong letter |
| F10 | Facets show how many results each other choice would give |
| F11 | The mean nDCG@10 over the given queries is at least 0.75 |
| F12 | `salary` becomes `salary_range` without one failed request, and old clients go on working |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Two API instances and at least one worker.
- If OpenSearch, Redis or the mail server is down, people can still sign in, publish and apply. The rest follows later.
- If Keycloak is down, everybody with a valid token can go on.
- No module reads a table of another module, and none imports its inner files. A tool checks it in CI.
- PostgreSQL is the truth. You can delete the index at any time and build it again.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Search with a query, two filters and facets | p95 under 150 ms at 100 req/s | k6, 5 min |
| A job from its publication to the search | p95 under 2 s, never over 5 s | Histogram in the worker |
| Checking a token | under 1 ms, no network call | Benchmark |
| Checking rights | One query, p95 under 5 ms | k6 against `GET /applications/{application_id}` |
| Building the index with 100,000 published jobs | under 5 min, no failed search | `search-sync.test.ts` with `REINDEX_CMD` |
| Migration of 1,000,000 jobs at 50 req/s | 0 failed requests, p99 under 1 s | `migration.test.ts` with `MIGRATION_CMD`, and k6 |
| Longest lock that stops writers | under 100 ms | `log_lock_waits`, `deadlock_timeout` set to `100ms` |
| Seed data | 1,000 companies, 1,000,000 jobs (100,000 published), 500,000 applications | Count query |

## 10. Architecture

```mermaid
flowchart LR
  person([Browser or phone]) -->|login| kc[Keycloak]
  person -->|access token| lb[nginx]
  back([Back office]) -->|client credentials| kc
  back --> lb
  lb --> api
  kc -.->|public keys| api
  subgraph api [API, two instances]
    direction TB
    identity
    jobs
    applications
    search
    notifications
  end
  api --> pg[(PostgreSQL<br/>one schema per module<br/>and the outbox)]
  pg --> relay[Worker<br/>relay and consumers]
  relay <--> redis[(Redis<br/>queues)]
  relay --> os[(OpenSearch)]
  relay --> mail[Mailpit]
  search --> os
```

### The modules

| Module | Owns | Offers to others |
|--------|------|------------------|
| `identity` | Accounts, companies, members | Who is this? Which rights do they have in this company? |
| `jobs` | Jobs | A job by ID. Events about jobs |
| `applications` | Applications | Events about applications |
| `search` | The index in OpenSearch, no table | Nothing |
| `notifications` | Notifications | Nothing |

`search` and `notifications` only listen. If you delete their folders, the rest still compiles.

## 11. Data model

```mermaid
erDiagram
  USERS ||--o{ MEMBERSHIPS : has
  COMPANIES ||--|{ MEMBERSHIPS : has
  COMPANIES ||--o{ JOBS : offers
  JOBS ||--o{ APPLICATIONS : receives
  USERS ||--o{ APPLICATIONS : writes
  USERS ||--o{ NOTIFICATIONS : receives
```

| Schema and table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `identity.users` | `issuer`, `subject`, `email`, `email_verified`, `display_name` | `(issuer, subject)` is unique. `email` is **not** |
| `identity.companies` | `name` | |
| `identity.memberships` | `company_id`, `user_id`, `role`, `departments` | `(company_id, user_id)` is unique |
| `jobs.jobs` | `company_id`, `department`, `status`, `version`, `salary_…`, `published_at` | Lower end ≤ upper end |
| `applications.applications` | `job_id`, `candidate_id`, `status` | `(job_id, candidate_id)` is unique |
| `notifications.notifications` | `user_id`, `event_id`, `type`, `status` | |
| `platform.outbox` | `id`, `type`, `payload`, `occurred_at`, `published_at` | Written in the transaction of the change |
| `platform.handled_events` | `consumer`, `event_id` | `(consumer, event_id)` is unique |
| `platform.idempotency_keys` | `caller`, `key`, `fingerprint`, `response` | `(caller, key)` is unique |

There are no foreign keys between the schemas of two modules. The arrows above that cross a border are only IDs.

## 12. Important sequences

### An application

```mermaid
sequenceDiagram
  participant C as Candidate
  participant A as API
  participant DB as PostgreSQL
  participant W as Worker
  participant Q as Redis
  C->>A: POST /jobs/7/applications
  A->>DB: BEGIN, application, outbox row, COMMIT
  A-->>C: 201
  W->>DB: rows without published_at?
  W->>Q: one entry for each consumer
  W->>DB: published_at = now()
  Note over W,Q: a crash before this line repeats the event
  Q->>W: event 41 for "notifications"
  W->>DB: BEGIN, handled_events (notifications, 41), notification, COMMIT
```

### A job goes into the index

```mermaid
sequenceDiagram
  participant W1 as Consumer 1
  participant W2 as Consumer 2
  participant J as Module jobs
  participant S as OpenSearch
  W1->>J: job 7? version 5
  W2->>J: job 7? version 6
  W2->>S: write version 6
  W1->>S: write version 5
  S-->>W1: 409, version 6 is newer
  Note over W1: this is fine, not an error
```

### An application in its life

```mermaid
stateDiagram-v2
  [*] --> submitted
  submitted --> in_review
  in_review --> interview
  interview --> offer
  offer --> hired
  submitted --> rejected
  in_review --> rejected
  interview --> rejected
  offer --> rejected
  submitted --> withdrawn
  in_review --> withdrawn
  interview --> withdrawn
  offer --> withdrawn
  hired --> [*]
  rejected --> [*]
  withdrawn --> [*]
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `GET /me`, `/me/applications`, `/me/notifications` | person | Own things |
| `POST /companies` | back office | Add a company |
| `GET /companies/{id}`, `/companies/{id}/members`, `PUT`, `DELETE /companies/{id}/members/{user_id}` | everybody, admin | Companies and members |
| `GET`, `POST /companies/{id}/jobs` | members by department | All jobs of a company, write one |
| `GET /jobs`, `GET /jobs/{id}` | everybody | Read |
| `PATCH /jobs/{id}`, `POST /jobs/{id}/publish`, `/close` | admin, recruiter | Change |
| `POST`, `GET /jobs/{id}/applications` | person, members by department | Apply, read |
| `GET /applications/{id}`, `PUT /applications/{id}/status`, `POST /applications/{id}/withdraw` | candidate, members by department | One application |
| `GET /search/jobs` | everybody | Search |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | none | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| A forged token | RS256 only, and the key comes only from the issuer in your configuration |
| A real token for another service | `aud` must contain this API |
| An ID token from somebody's log | Refused, although signature and issuer are right |
| A new person with an old email address | Accounts belong to `(iss, sub)`. The email never links anything |
| Changing an ID in the URL | One place decides about rights. Invisible things give `404` |
| A forgotten check on a new route | A route without a declared rule does not start, or answers with an error |
| Recruiters who look up colleagues | Department rules, own applications hidden, every decision in the log with the ID of the person |
| Query language in the search field | The input is always a value and never part of a query string |
| Mail to somebody else's address | Only to addresses that Keycloak calls verified |
| Personal data in logs, events and the index | IDs instead of names. No applications in OpenSearch |

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, OpenSearch, Keycloak, Mailpit, nginx, two API containers, one worker, Prometheus, Grafana and GlitchTip. Versions are in the [baseline](../BASELINE.md#1-versions). No cloud account is needed.

OpenSearch and Keycloak need about 2 GB of memory together. If your computer is small, start Prometheus, Grafana and GlitchTip only for M8, with a Compose profile.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 02 | [JWT](../../02-authentication-authorization/04-jwt/), [OAuth 2](../../02-authentication-authorization/06-oauth2/), [OpenID Connect](../../02-authentication-authorization/07-openid-connect/), [Single sign-on](../../02-authentication-authorization/09-single-sign-on/), [Access control models](../../02-authentication-authorization/11-access-control-models/) |
| 03 | [OpenAPI](../../03-api-development/05-openapi/), [Errors and validation](../../03-api-development/02-errors-and-validation/) |
| 04 | [Transactions](../../04-databases/05-transactions-and-acid/), [Migrations](../../04-databases/09-migrations/) |
| 06 | [Layers and ports](../../06-backend-architecture/01-layers-and-ports/), [Monolith vs microservices](../../06-backend-architecture/03-monolith-vs-microservices/), [Outbox](../../06-backend-architecture/08-outbox-and-idempotent-consumers/) |
| 10 | [How search works](../../10-search-file-handling/06-how-search-works/), [Elasticsearch](../../10-search-file-handling/08-elasticsearch/), [Keeping the index in sync](../../10-search-file-handling/09-keeping-the-index-in-sync/), [Relevance](../../10-search-file-handling/10-relevance-and-semantic-search/) |
| 11 | [Continuous integration](../../11-devops/08-continuous-integration/), [Continuous delivery](../../11-devops/09-continuous-delivery/) |
| 12 | [Error tracking](../../12-monitoring/10-error-tracking-and-profiling/) |
| 15 | [Branching strategies](../../15-development-workflow/02-branching-strategies/), [Pull requests](../../15-development-workflow/05-pull-requests-and-code-review/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Node.js in the version of the [baseline](../BASELINE.md#1-versions), Docker with Compose, Git
- 6 GB of free memory for Docker
- TypeScript with decorators, and what dependency injection is
- SQL transactions, and what a lock is

## 18. Set up

1. Create an empty repository outside this course, for example `hirehub/`.
2. Copy [openapi.yaml](openapi.yaml) and the folder [acceptance/relevance](acceptance/relevance/) into it.
3. Follow [milestone M1](milestones.md#m1--a-monolith-with-walls). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL`, `REDIS_URL` | PostgreSQL and Redis | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `OPENSEARCH_URL` | OpenSearch | required | Compose |
| `SEARCH_TIMEOUT_MS` | Patience for one search | `2000` | `2000` |
| `OIDC_ISSUER` | Must be equal to `iss` | required | `http://localhost:8180/realms/hirehub` |
| `OIDC_DISCOVERY_URL` | Where your containers load the discovery document | from `OIDC_ISSUER` | `http://keycloak:8080/realms/hirehub/.well-known/openid-configuration` |
| `OIDC_AUDIENCE` | Name of this API | required | `hirehub-api` |
| `SMTP_URL`, `MAIL_FROM` | Mail server and sender | required | Mailpit |
| `CORS_ORIGINS` | Origins of the web app | required | `http://localhost:5173` |
| `OUTBOX_POLL_MS` | How often the relay looks for new events | `1000` | `200` |
| `SENTRY_DSN` | Address of GlitchTip | required | empty turns it off |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including two APIs and the worker
npm test                          # your own tests
npm run search:reindex            # builds a new index and switches to it
npm run events:replay -- --minutes 10   # publishes the events of the last 10 minutes again
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/07-hirehub-nestjs/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for Keycloak, the variables, and for running one milestone at a time.

## 20. When you are done

- You can delete the search index in front of others, build it again, and show that nothing is missing.
- You can kill the worker again and again while people apply, and count the notifications.
- You can say how good your search is, with a number, and name the change that helped most.
- You can change a column that everybody uses, at noon, and nobody notices.

---

← [GymFlow](../06-gymflow-express/) · [Build it: milestones](milestones.md) →
