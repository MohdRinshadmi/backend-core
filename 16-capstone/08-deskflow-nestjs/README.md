# Project 08 — DeskFlow

> One forgotten `WHERE tenant_id = …`, and a customer reads the complaints of another one. So do not build a system in which nobody may ever forget it.

**Stack:** NestJS 12, TypeScript, PostgreSQL, Redis, BullMQ, GraphQL, Keycloak · **Level:** Intermediate · **Milestones:** 9

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract, with the table of rights and the messages of the WebSocket |
| [schema.graphql](schema.graphql) | The GraphQL contract, with its limits |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished service, and a [query](acceptance/rls-audit.sql) that finds unprotected tables |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

DeskFlow is a help desk that many companies share. Their customers send questions, which become tickets. Their employees, the *agents*, answer. Each company sees only its own tickets, signs in with its own login, and has its own promises: "we answer within one hour, during office hours".

A company that uses DeskFlow is called a **tenant**. All tenants use the same program and the same tables. This is cheap and easy to operate. It is also dangerous, and most of this project is about that danger.

Three things make it hard. A mistake in your code must not show one tenant the data of another. A company that switches off an employee expects that this counts *now*. And one tenant that moves 10,000 old tickets must not make the alarms of all others late.

## 2. A day with DeskFlow

- A new developer writes a query and forgets the tenant. Nothing leaks, because the database refuses.
- Somebody changes the ID in the address to one from another company. They get the same answer as for an ID that does not exist.
- An employee is fired at 14:00. The directory of the company says so at 14:00:10. Their login token is valid until 14:05.
- Maya and Olga open the same ticket. Both see that the other one is there, and only one answers.
- A customer sends a message with `<img src=x onerror=…>` in it. Forty agents will open it, all of them signed in.
- A ticket arrives on Friday at 16:30, with one hour to answer. The offices close at 17:00, and in the night of Sunday the clocks change.
- A tenant moves in with 10,000 old tickets. Another one waits for an alarm that is due in three seconds.
- The login server of one company is down. Two hundred other companies do not notice.

## 3. Who uses it

| User | Signs in with | Can |
|------|---------------|-----|
| Admin of a tenant | The login of their company | Everything in the tenant: roles, tokens, SLA policy, imports |
| Agent | the same | Read and answer tickets |
| Viewer, for example a product manager | the same | Read |
| Directory of the company | A token for SCIM | Create, change and switch off accounts |
| Website or mail program of the company | A token for intake | Create tickets and messages |
| Back office of DeskFlow | A key | Add and suspend tenants. No access to tickets |

The customers who ask for help have no account. They write through the website or by email, and these programs pass it on.

## 4. Real-world analogy

**An office building with many companies.**

All companies share the walls, the lifts and the electricity (**one system**). Each floor has its own door. The guard at the entrance looks at your badge and lets you out only at your floor (**tenant guard**). If the guard sleeps, the door on each floor is still locked (**row-level security**). You need both.

Each company makes its own badges, and the building only checks whether a badge is real and to which floor it belongs (**single sign-on**). When somebody leaves a company, the personnel office calls the building, and the badge stops working at once (**SCIM**). Nobody waits until its printed date.

There is one goods lift. If a company moves in with 10,000 boxes, the others would wait all day. So the lift takes one load from each floor in turn (**fair scheduling**). And nobody ever puts the boxes in front of the fire alarm (**a separate queue for timers**).

## 5. Scope

- Tenants, with a check in the code *and* in the database
- Sign-in with the identity provider of each tenant
- Accounts that come from the directory of the company, with SCIM
- Tickets and comments in HTML that can never run a script
- GraphQL for reading, without N+1 queries, and with limits
- Live updates with WebSockets, over several instances
- SLA clocks that know office hours, time zones and holidays
- Limits and fair turns, so that no tenant disturbs another

## 6. Not in scope

| Left out | Why |
|----------|-----|
| A web app, and pages for customers | The API is enough |
| Reading emails | A program calls the intake API. Parsing mail is a project of its own |
| Attachments and pictures | Practised in [DocDrop](../05-docdrop-express/). Pictures from foreign servers would also tell the sender when an agent reads the message |
| Searching in tickets | Practised in [HireHub](../07-hirehub-nestjs/) |
| SAML in your code | Keycloak translates it, see milestone M3 |
| SCIM groups | Roles come with the account. Groups are a good extension |
| Invoices for tenants | Practised in [GymFlow](../06-gymflow-express/) |
| One database per tenant | Compare it in an ADR, but do not build it |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | A token counts only for the tenant whose identity provider issued it for this tenant |
| F2 | Things of another tenant give `404`, exactly like things that do not exist. This also holds if a query forgets the tenant |
| F3 | Rights follow the table in [openapi.yaml](openapi.yaml). A new role is valid from the next request |
| F4 | An account is known by tenant, issuer and subject. The same person can have different roles in two tenants |
| F5 | An account that the directory switches off is closed from the next request on, and its WebSockets within 5 s. Its open tickets go back to the team |
| F6 | HTML from people is cleaned. Nothing in it can run, wherever it is shown |
| F7 | One GraphQL request reads everything for a screen: 50 tickets with assignee, comments and authors, with at most 4 SQL queries |
| F8 | A GraphQL query over depth 8 or cost 1,000 is refused before it runs |
| F9 | Each change reaches all agents who watch, on every instance. They also see who else has the ticket open |
| F10 | SLA clocks count only office hours, in the time zone of the tenant, without holidays. The second clock pauses while the customer has to answer |
| F11 | A missed target is noticed within 5 s, exactly once, also if Redis lost its data |
| F12 | Limits are per tenant. 10,000 waiting tickets of one tenant do not delay the timers of another one by more than 5 s |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Two API instances and at least one worker.
- The service connects to PostgreSQL with a role that cannot get around row-level security.
- If Redis is down, people can still read and write tickets. Live updates and imports wait. Missed targets are noticed after Redis is back.
- If the identity provider of one tenant is down, no other tenant is slower.
- A new tenant needs one request, no deployment and no migration.
- PostgreSQL is the truth about tickets, dates and imports. Redis holds only alarms, counters and messages in transit.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| `GET /t/{tenant}/tickets`, 200 req/s over 100 tenants | p95 under 100 ms | k6, 5 min |
| The GraphQL query for one screen (50 tickets), 50 req/s | p95 under 200 ms, at most 4 SQL queries | k6, and `/metrics` |
| Cost of row-level security for the ticket list | under 10% more time than without | `EXPLAIN (ANALYZE, BUFFERS)` as owner and as service |
| From a change to the screen of another agent, on the other instance | p95 under 500 ms | Script with two WebSockets |
| Open WebSockets per instance | 5,000, with less than 1 GB of memory | Script, 10 min |
| Noticing a missed target | p99 under 2 s, never over 5 s | Histogram in the worker |
| Importing | at least 100 tickets per second for one tenant alone | `noisy-neighbour.test.ts`, and the worker metrics |
| Seed data | 500 tenants, 1,000,000 tickets, 5,000,000 comments. One tenant has 30% of them | Count query |

## 10. Architecture

```mermaid
flowchart LR
  agent([Agent]) -->|sign in| idp[Identity provider<br/>one for each tenant]
  agent -->|token| lb[nginx]
  dir([Directory of the company]) -->|SCIM| lb
  site([Website of the company]) -->|intake| lb
  lb --> api[API, two instances<br/>REST, GraphQL, WebSocket]
  idp -.->|public keys| api
  api -->|role without bypass| pg[(PostgreSQL<br/>row-level security)]
  api <-->|messages, tickets for sockets, limits| redis[(Redis)]
  redis --> timers[Worker: timers]
  redis --> imports[Worker: imports]
  timers --> pg
  imports --> pg
```

### Four walls between two tenants

| Wall | Stops |
|------|-------|
| Token check with the settings of *this* tenant | Somebody from another company |
| Guard: the tenant comes from the path, and never from the body | A tenant ID that somebody invents |
| Row-level security in PostgreSQL | A query that forgot the tenant |
| Composite foreign keys `(tenant_id, id)` | A ticket that points to a person of another tenant |

If one of them has a hole, the next one still holds.

## 11. Data model

```mermaid
erDiagram
  TENANTS ||--|{ AGENTS : employs
  TENANTS ||--o{ SERVICE_TOKENS : has
  TENANTS ||--|| SLA_POLICIES : promises
  TENANTS ||--o{ TICKETS : owns
  AGENTS |o--o{ TICKETS : handles
  TICKETS ||--|{ COMMENTS : has
  TICKETS ||--|{ SLA_CLOCKS : has
  TENANTS ||--o{ IMPORT_ITEMS : waits
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `tenants` | `id`, `slug`, `status`, `issuer`, `audience`, `just_in_time`, limits, `last_ticket_number` | `slug` is unique, and so is `(issuer, audience)` |
| `agents` | `tenant_id`, `id`, `issuer`, `subject`, `user_name`, `email`, `role`, `active`, `deleted_at` | Key `(tenant_id, id)`. `(tenant_id, issuer, subject)` is unique, and `(tenant_id, lower(user_name))` for accounts that are not deleted |
| `service_tokens` | `tenant_id`, `id`, `purpose`, `token_hash` | |
| `tickets` | `tenant_id`, `id`, `number`, `status`, `priority`, `assignee_id` | Key `(tenant_id, id)`. `(tenant_id, number)` is unique. `(tenant_id, assignee_id)` points to `agents` |
| `comments` | `tenant_id`, `id`, `ticket_id`, `author_id`, `visibility`, `body_raw`, `body_html` | `(tenant_id, ticket_id)` and `(tenant_id, author_id)` point to their tables |
| `sla_clocks` | `tenant_id`, `ticket_id`, `kind`, `target_seconds`, `used_seconds`, `running_since`, `due_at`, `completed_at`, `breached_at` | Key `(tenant_id, ticket_id, kind)` |
| `sla_policies` | `tenant_id`, `time_zone`, `business_hours`, `holidays`, `targets` | |
| `imports`, `import_items` | `tenant_id`, `id`, `position`, `input`, `ticket_id` | An item creates at most one ticket |
| `idempotency_keys` | `caller`, `key`, `fingerprint`, `response` | `(caller, key)` is unique. The caller includes the tenant |

Every table with a `tenant_id` has row-level security. Only `tenants` and `idempotency_keys` have none. Think about who may read them.

## 12. Important sequences

### A request and its tenant

```mermaid
sequenceDiagram
  participant C as Agent of acme
  participant A as API
  participant DB as PostgreSQL
  C->>A: GET /t/acme/tickets/7 with a token
  A->>A: tenant acme: issuer, audience, status
  A->>A: check the token against acme
  A->>DB: BEGIN
  A->>DB: set_config('app.tenant_id', acme, true)
  A->>DB: SELECT … FROM tickets WHERE id = 7
  Note over DB: the policy adds "and tenant_id = acme"
  A->>DB: COMMIT
  Note over A,DB: the setting ends here, and the connection goes back clean
  A-->>C: 200, or 404
```

### An employee leaves

```mermaid
sequenceDiagram
  participant D as Directory
  participant A as API 1
  participant DB as PostgreSQL
  participant R as Redis
  participant B as API 2
  participant E as Employee
  D->>A: PATCH /scim/v2/Users/7, active = false
  A->>DB: active = false, open tickets back to the team
  A->>R: agent 7 is out
  A-->>D: 200
  R->>B: agent 7 is out
  B->>E: close 4403
  E->>B: GET /t/acme/tickets, token valid for 5 min
  B-->>E: 403 deactivated
```

### The second clock of a ticket

```mermaid
stateDiagram-v2
  [*] --> running : created
  running --> paused : ticket is pending
  paused --> running : ticket is open
  running --> met : solved in time
  running --> breached : time is over
  met --> running : opened again
  breached --> [*]
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml) and [schema.graphql](schema.graphql). `{t}` stands for `/t/{tenant}`.

| Method and path | Who | Purpose |
|---|---|---|
| `POST /tenants`, `GET`, `PATCH /tenants/{tenant}` | back office | Add, suspend, limit |
| `GET {t}/me`, `{t}/agents`, `PATCH {t}/agents/{id}` | agents, admin | People and roles |
| `GET`, `POST {t}/service-tokens`, `DELETE …/{id}` | admin | Tokens for programs |
| `{t}/scim/v2/Users`, `…/{id}`, `…/ServiceProviderConfig` | directory | Accounts |
| `GET`, `POST {t}/tickets`, `GET`, `PATCH …/{id}` | agents, intake | Tickets |
| `GET`, `POST {t}/tickets/{id}/comments`, `GET …/print` | agents, intake | Comments, and a page for printing |
| `POST {t}/graphql` | agents | Read everything for a screen |
| `POST {t}/ws-tickets`, `GET /live?ticket=` | agents | Live updates |
| `GET`, `PUT {t}/sla-policy` | agents, admin | Office hours and targets |
| `POST {t}/ticket-imports`, `GET …/{id}` | admin, agents | Many tickets at once |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | none | Run it |

**Why two styles?** GraphQL is good at reading a screen in one request. REST is good at commands: a status code, an idempotency key, one clear right. So GraphQL only reads here.

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| A query without the tenant | Row-level security, and a role that cannot bypass it. A test looks at every table |
| A setting that stays on a pooled connection | Only settings that end with the transaction |
| A token of another tenant | Issuer and audience are compared with the settings of the tenant in the path |
| A tenant that runs its own evil identity provider | It can invent every subject and email. So accounts belong to tenant *and* issuer, and nothing is ever linked by email |
| An issuer address that points into your network | Only `https`, no private addresses, a timeout, no redirects. See [SSRF](../../08-security/07-ssrf/) |
| Finding out who your customers are | Unknown tenants answer like wrong tokens |
| A fired employee with a valid token | The account is checked with every request, and open sockets are closed |
| Scripts in messages | An allow-list for tags and attributes, and a strict policy on the only HTML page |
| A tiny GraphQL query with a giant answer | Depth and cost are checked before it runs |
| One tenant uses up everything | Limits for requests, waiting tickets and turns in the queue |
| Service tokens in a leaked backup | Only hashes are stored |
| The back office key | It opens no tickets. Every use is in the log |

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, Keycloak, nginx, two API containers, two workers (timers, imports), Prometheus and Grafana. Versions are in the [baseline](../BASELINE.md#1-versions). No cloud account is needed.

One Keycloak is enough. Each realm in it plays the login of another company.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 02 | [Authentication and authorization](../../02-authentication-authorization/01-authn-vs-authz/), [OpenID Connect](../../02-authentication-authorization/07-openid-connect/), [Single sign-on](../../02-authentication-authorization/09-single-sign-on/) |
| 03 | [GraphQL](../../03-api-development/06-graphql/), [WebSockets](../../03-api-development/08-websockets/), [Errors and validation](../../03-api-development/02-errors-and-validation/) |
| 04 | [Relational modeling](../../04-databases/01-relational-modeling/), [ORMs, N+1 and pools](../../04-databases/08-orms-and-connection-pools/), [Transactions](../../04-databases/05-transactions-and-acid/) |
| 07 | [Rate limiting](../../07-performance-scalability/08-rate-limiting/) |
| 08 | [Broken access control](../../08-security/08-broken-access-control/), [XSS](../../08-security/03-xss/), [CSP](../../08-security/04-csp-and-security-headers/), [SSRF](../../08-security/07-ssrf/) |
| 09 | [BullMQ](../../09-background-processing/03-bullmq/), [Priorities and fairness](../../09-background-processing/07-priorities-and-fairness/) |
| 13 | [Test data and isolation](../../13-testing/08-test-data-and-isolation/) |
| 14 | [Blast radius](../../14-production-engineering/04-blast-radius/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Node.js in the version of the [baseline](../BASELINE.md#1-versions), Docker with Compose, Git
- 5 GB of free memory for Docker
- NestJS: modules, guards, interceptors. If they are new to you, build [HireHub](../07-hirehub-nestjs/) first
- SQL transactions, foreign keys and indexes

## 18. Set up

1. Create an empty repository outside this course, for example `deskflow/`.
2. Copy [openapi.yaml](openapi.yaml) and [schema.graphql](schema.graphql) into it.
3. Follow [milestone M1](milestones.md#m1--a-foundation-that-knows-its-tenants). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL` | PostgreSQL, with the role of the *service* | required, secret | Compose |
| `MIGRATION_DATABASE_URL` | PostgreSQL, with the role that owns the tables. Only for migrations | required, secret | Compose |
| `REDIS_URL` | Redis | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `PUBLIC_URL` | Address of the API, for links in SCIM answers | required, `https` | `http://localhost:8080` |
| `BACK_OFFICE_KEY_SHA256` | SHA-256 of the key of the back office, in hex | required, secret | see [acceptance](acceptance/README.md#your-back-office-key) |
| `OIDC_ALLOW_HTTP` | Allows issuers without TLS and on private addresses | `false` | `true` |
| `OIDC_REWRITE` | Where your containers find an issuer: `<outside>=<inside>` | not set | `http://localhost:8180=http://keycloak:8080` |
| `OIDC_TIMEOUT_MS` | Patience for loading keys | `3000` | `3000` |
| `WS_HEARTBEAT_MS` | Time between two pings | `30000` | `1000` |
| `WS_MAX_BUFFER_BYTES` | Data that may wait for one slow client | `1048576` | `65536` |
| `WS_MAX_AGE_MS` | Then a connection needs a new ticket | `3600000` | `3600000` |
| `SLA_SWEEP_MS` | How often the worker looks for alarms that got lost | `30000` | `10000` |
| `IMPORT_TENANT_SHARE` | Tickets of one tenant that may be in the queue at once | `20` | `20` |
| `CORS_ORIGINS` | Origins of the web app. Also for `frame-ancestors` of the printed page | required | `http://localhost:5173` |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including two APIs and the workers
npm test                          # your own tests
npm run tickets:clean-again       # cleans all stored messages with the current rules
npm run check:rls                 # fails if a table with a tenant has no protection
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/08-deskflow-nestjs/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for Keycloak, the variables, and for running one milestone at a time.

## 20. When you are done

- You can delete the tenant from a query in front of others, and show that still nothing leaks.
- You can switch off an account in a directory, and see the browser of this person lose its connection.
- You can show the four SQL queries behind a screen with 50 tickets.
- You can empty Redis, and no alarm is lost.
- You can explain why the big customer no longer slows down the small one, with a graph.

---

← [HireHub](../07-hirehub-nestjs/) · [Build it: milestones](milestones.md) →
