# Project 13 — PayWave

> "Your balance is €42.17." Fine. Can you prove it? From the first cent, in the right order, and also after somebody has deleted the wrong table?

**Stack:** NestJS 12, TypeScript, PostgreSQL, Vault, Kubernetes, Argo Rollouts, OpenTelemetry · **Level:** Advanced · **Milestones:** 10

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract |
| [bank.yaml](bank.yaml) | The bank that you call, and its settlement file. The tests play it |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished cluster |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

PayWave is a wallet. People put money in, send it to friends, and take it out again.

Most programs save the present: `balance = 42.17`. PayWave saves the past: every movement, in order, and never changed. The balance is calculated. This is **event sourcing**, and it gives you a proof for free. It also makes many simple things hard, and this project shows you both.

Around the ledger, you build what money needs: a second factor that belongs to *one* payment, passports for services, keys that can be changed, a comparison with the bank, releases that go back by themselves, and a database that you have really restored once.

## 2. A day with PayWave

- Ann has €100. Twenty payments of €30 arrive in the same millisecond.
- A thief has Ann's password, and tries to add a passkey of their own.
- The thief sends €499, and €499, and €499, because the limit is €500.
- Bob pays, and looks at his balance 5 ms later. The copy for reading is 40 ms behind.
- The bank repeats the message about a deposit eight times. Another one never arrives.
- The settlement file has 50,000 lines. After 31,000, the worker dies.
- A backup disk is lost in a taxi.
- Eve wants to be deleted. Events are never deleted.
- The new version has a bug in one of ten requests.
- At 15:04, somebody runs a script against the wrong database. It is 15:20 now.

## 3. Who uses it

| User | Can |
|------|-----|
| Customer | See the balance and every entry, send money, take it out, leave |
| The bank | Tell us about deposits |
| Operator | Check the books, rebuild projections, compare settlements. Sees no names |

## 4. Real-world analogy

**An old bookkeeper.**

The bookkeeper has one thick book, writes with ink, and never uses an eraser. If something was wrong, there is a new line: "correction of line 311". Whoever wants to know what is in the cash box adds up the lines (**event sourcing**).

Nobody wants to add up ten thousand lines. So there is a small number in pencil at the end of every hundredth line (**snapshot**). And on the wall hangs a blackboard with all balances, for everybody who only wants to look (**projection**). It is wiped and written again when it is dirty. If the blackboard and the book differ, the book is right.

Each movement has two lines: what leaves one place, arrives at another one (**double entry**). The sum of all lines is zero, always. If it is not, somebody stops the work and searches.

Once a week, the bank sends its own book, and both are compared, line by line (**reconciliation**).

## 5. Scope

- Accounts, sessions, an authenticator app, recovery codes and passkeys
- Payments that are confirmed one by one
- An event store on PostgreSQL, with snapshots, and double entry
- Projections that can be built again while people read
- Deposits, payouts and settlements with a bank
- mTLS between services, credentials that live for one hour, network policies
- Encrypted fields with keys that change
- SLOs, canary releases, a restore to one exact moment

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Real money, licences, identity checks | This is a legal topic. The technical part is hard enough |
| Several currencies | Practised in [SplitEasy](../03-spliteasy-fastapi/). With exchange rates, a transfer has four lines instead of two |
| Refresh tokens | Practised in [ClinicBook](../01-clinicbook-fastapi/). A wallet asks again after 15 minutes |
| Sign in with a passkey | A good extension. Here, passkeys confirm payments |
| A message broker | The events are in PostgreSQL, and the projector reads them there. [FlashCart](../12-flashcart-express/) has the version with a broker |
| Automatic corrections after a reconciliation | A computer finds differences. A person decides |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | A payment between wallets is complete when the answer comes, or nothing has happened |
| F2 | No wallet is ever below zero, whatever happens at the same time |
| F3 | Every movement has two sides. Their sum is zero at every position |
| F4 | A payment above the limit waits for a second factor. The limit counts the sum of 24 hours |
| F5 | A confirmation is for one payment, with its amount and its recipient |
| F6 | A code works once. Five wrong ones in a row lock all codes |
| F7 | Whoever has written something sees it with the next request |
| F8 | Balances of the past can be asked for |
| F9 | A projection can be built again, and no reader notices |
| F10 | A repeated message of the bank changes nothing. A payout reaches the bank once |
| F11 | Every difference to the settlement file is found, and explained |
| F12 | Somebody who leaves is forgotten. The books still agree |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), with [section 11](../BASELINE.md#11-advanced-projects-only), and:

- Every connection is encrypted, also between two pods. The ledger knows by certificate who is calling.
- No password of a database lives for more than one hour. Nobody knows one by heart.
- No event contains personal data. IBANs and phone numbers are encrypted in every table and every backup.
- Every service runs with at least two copies, except the projector, which has one that works and one that waits.
- When the projector is away, payments work. When Vault is away for some minutes, small payments work.
- The rules of the ledger have a mutation score of at least 85%.

### The promise

| | |
|---|---|
| **SLI** | Part of `POST /transfers` and of confirmations that are good: no `5xx`, and faster than 500 ms |
| **SLO** | 99.9% in 28 days. The budget is 40 minutes |
| **Second promise** | 99% of payments are in the projections within 1 second |
| **Not a promise, but a law** | The books agree. One single cent rings the alarm `BooksDoNotAgree` |

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets), but with **6 vCPU and 12 GB** for Docker, because ten systems share them.

| Requirement | Target | Measurement |
|---|---|---|
| Payments between random wallets, 300/s | p95 under 300 ms, p99 under 500 ms | k6, 5 min |
| `GET /wallet`, 1,000 req/s | p95 under 100 ms | k6, at the same time |
| Payments to one popular shop, 50/s | p95 under 500 ms, no `409`, no lost payment | k6. One stream, many writers |
| Lag of the projections during all this | p99 under 1 s | Metrics |
| Building all projections again | under 10 min, without an effect on readers | `docs/perf/` |
| Settlement with 50,000 lines | under 60 s, and memory stays under 256 MB | `reconciliation.test.ts` |
| Restore | **RPO 5 min, RTO 30 min** | The drill in [M10](milestones.md#m10--the-worst-day) |
| Bad canary | gone within 3 min, fewer than 15% of all payments fail in this time | `resilience.test.ts` |
| Seed data | 20,000 wallets, 2,000,000 events | Count query |

## 10. Architecture

```mermaid
flowchart LR
  c([Customers]) -->|TLS| gw[Envoy Gateway<br/>canary weights]
  subgraph cluster [kind cluster, mTLS on every arrow]
    gw --> api[api<br/>accounts, second factor, reading]
    api -->|commands| led[ledger<br/>rules, event store]
    led --> es[(PostgreSQL<br/>events, snapshots)]
    prj[projector] -->|events| led
    prj --> rd[(PostgreSQL<br/>accounts, projections)]
    api --> rd
    rec[reconciler<br/>payouts, settlements] --> led
    api & led & rec -.->|credentials, encryption| v[Vault]
  end
  rec <--> bank([FakeBank])
  bank -->|deposits| gw
```

| Service | Does | May call the ledger for |
|---------|------|-------------------------|
| `api` | Everything that customers see. Knows names and phone numbers | Commands of a customer, one balance |
| `ledger` | Rules about money, and the only place where events are written. Knows only IDs | – |
| `projector` | Turns events into tables for reading | Reading all events |
| `reconciler` | Sends payouts, reads settlement files, finds differences | Booking and returning payouts, reading by settlement |

The tests call the ledger directly, with certificates. For this, it needs `GET /readyz` for every friend, `GET /events?after=<position>&limit=<n>` for `projector` and `reconciler`, and `POST /commands` for `api` and `reconciler`. Everything else about its API is your decision.

### What is where?

| Data | Where | Why |
|------|-------|-----|
| "Wallet 7 sent 25.00 to wallet 9" | Event | It is a fact, and never changes |
| Name, email, phone, IBAN | Tables of `api`, partly encrypted | People change them, and may ask to be forgotten |
| The note of a payment | Table of `api` | People write private things into it |
| Balance and statement | Projections | A copy that can be deleted |

## 11. Data model

```mermaid
erDiagram
  STREAMS ||--|{ EVENTS : contains
  STREAMS ||--o{ SNAPSHOTS : "is shortened by"
  ACCOUNTS ||--o{ PASSKEYS : has
  ACCOUNTS ||--o{ RECOVERY_CODES : has
  ACCOUNTS ||--o{ TRANSFERS : sends
  BALANCES ||--o{ ENTRIES : "is explained by"
  RECONCILIATIONS ||--o{ DIFFERENCES : finds
```

| Database | Table | Important columns | What the database must guarantee |
|----------|-------|-------------------|----------------------------------|
| ledger | `events` | `position`, `stream_id`, `version`, `type`, `data`, `occurred_at`, `command_id` | `UNIQUE (stream_id, version)`. The user of the service may insert and read, and nothing else |
| | `snapshots` | `stream_id`, `version`, `state` | |
| | `commands` | `id`, `result` | Primary key. A command is done once |
| api | `accounts` | `email`, `password_hash`, `phone_encrypted`, `phone_index`, `iban_encrypted`, `closed_at` | Unique email and `phone_index` |
| | `sessions`, `recovery_codes`, `passkeys` | Hashes, and never the thing itself | |
| | `transfers` | `sender_id`, `amount_minor`, `status`, `expires_at`, `note` | |
| | `projection_state` | `name`, `position`, `table_version` | Changed in the same transaction as the projection |
| | `balances_v1`, `entries_v1` | | |
| reconciler | `payouts`, `reconciliations`, `differences`, `file_lines` | | One running reconciliation for each settlement |

## 12. Important sequences

### A large payment

```mermaid
sequenceDiagram
  participant P as Phone
  participant A as api
  participant L as ledger
  P->>A: POST /transfers, 800 EUR to Bob
  A->>A: more than the limit
  A-->>P: 201 needs_confirmation
  P->>A: passkey-options for this transfer
  A-->>P: challenge = random + hash of (transfer, amount, recipient)
  P->>P: finger
  P->>A: signed answer
  A->>A: right key, right challenge, never used before
  A->>L: command "transfer", ID = ID of the transfer
  L->>L: read the stream, check the rules, append 2 events
  L-->>A: position 81,244
  A-->>P: 200 completed, Ledger-Position: 81244
  P->>A: GET /wallet, Min-Ledger-Position: 81244
  A-->>P: a balance that contains the payment
```

### Two payments from one wallet

```mermaid
sequenceDiagram
  participant A as Payment A
  participant L as Stream of the wallet
  participant B as Payment B
  A->>L: read: version 12, 100 EUR
  B->>L: read: version 12, 100 EUR
  A->>L: append as version 13: -80
  L-->>A: done
  B->>L: append as version 13: -80
  L-->>B: version 13 exists already
  B->>L: read again: version 13, 20 EUR
  B->>B: the rule says no: insufficient_funds
```

Nobody had to wait for a lock, and no cent was spent twice. A payment has *two* wallets, though. What does that change? [M3](milestones.md#m3--ink) asks.

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `POST /accounts`, `POST /auth/login`, `POST /auth/logout` | everybody | Accounts and sessions |
| `GET /me`, `PUT /me/bank-account`, `POST /me/closure` | customer | My data |
| `POST /me/totp`, `POST /me/totp/confirm`, `POST /me/totp/removal` | customer | Authenticator app |
| `POST /me/passkeys/options`, `POST /me/passkeys`, `GET /me/passkeys`, `DELETE /me/passkeys/{passkey_id}` | customer | Passkeys |
| `GET /wallet`, `GET /wallet/entries` | customer | Reading |
| `POST /transfers`, `GET /transfers/{transfer_id}` | customer | Sending |
| `POST /transfers/{transfer_id}/passkey-options`, `POST /transfers/{transfer_id}/confirmation` | customer | Confirming |
| `POST /bank/deposits` | bank | Money arrives |
| `GET /operations/ledger`, `GET /operations/wallets/{wallet_id}/check` | operator | Do the books agree? |
| `GET /operations/projections`, `POST /operations/projections/{name}/rebuild` | operator | The read side |
| `POST /operations/reconciliations`, `GET /operations/reconciliations/{reconciliation_id}`, `GET /operations/reconciliations/{reconciliation_id}/differences` | operator | Comparing with the bank |
| `GET /healthz`, `GET /readyz`, `GET /version` | nobody | Run it |

## 14. Security requirements

The complete threat model is your work in [M1](milestones.md#m1--what-can-go-wrong). These are the threats that must be in it:

| Threat | Requirement |
|--------|-------------|
| A stolen password | Not enough for a large payment, a new passkey or a new bank account |
| Many small payments instead of a large one | The limit counts 24 hours, and two at the same moment cannot pass together |
| A confirmation for one payment is used for another | The challenge contains amount and recipient. It works once |
| Guessing codes | Five attempts, also if all of them come at once |
| Locking somebody else out | Wrong passwords do not end sessions. Locked codes do not stop passkeys |
| Trying out phone numbers | A limit for unknown recipients |
| A pod is taken over | Certificates with roles, network policies, and a user for the database that cannot update or delete events |
| A stolen backup | Encrypted fields. The key is in another system |
| A stolen password of the database | It ends within one hour, and can be ended at once |
| An operator is curious | Operators see IDs and amounts, and never names. Who looked at what is written down |
| Somebody changes the past | No `UPDATE` and no `DELETE` on events, for nobody. The trial balance runs all the time |

## 15. Infrastructure

A kind cluster with four services of your own, and with PostgreSQL (with an archive of its log in SeaweedFS), Vault, cert-manager, Envoy Gateway, Argo Rollouts, the OpenTelemetry Collector, Tempo, Loki, Prometheus, Grafana and Chaos Mesh. Versions are in the [baseline](../BASELINE.md#1-versions). In addition, checked on 2026-12-30:

| Tool | Version | For |
|------|---------|-----|
| cert-manager | v1.22.0 | Certificates of services |
| Argo Rollouts, with the plugin for the Gateway API | v1.11.0, v0.18.0 | Canary |
| CloudNativePG, with the Barman Cloud plugin | v1.31.0, v0.16.0 | PostgreSQL with archive and restore. pgBackRest 2.60 is a good way without an operator |
| `@simplewebauthn/server` | 14.2.1 | Passkeys |
| `otplib` | 13.6.0 | Authenticator app |
| `fast-check` | 5.0.1 | Property-based tests |
| `@stryker-mutator/core` | 10.3.0 | Mutation tests |

| Address on your machine | System |
|---|---|
| `https://localhost:8443` | The gateway. `http://localhost:8080` only sends people there |
| `https://localhost:9443` | The ledger, for `mtls.test.ts`. Only in the test cluster, with `kubectl port-forward` |
| `http://localhost:9090`, `:3000`, `:3100`, `:3200` | Prometheus, Grafana, Loki, Tempo |

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [HTTPS](../../01-http-fundamentals/02-https/) |
| 02 | [MFA and passkeys](../../02-authentication-authorization/08-mfa-and-passkeys/), [Service authentication](../../02-authentication-authorization/10-service-authentication/) |
| 04 | [Backups and operations](../../04-databases/11-backups-and-operations/) |
| 06 | [Domain-driven design](../../06-backend-architecture/02-domain-driven-design/), [CQRS](../../06-backend-architecture/10-cqrs/), [Event sourcing](../../06-backend-architecture/11-event-sourcing/) |
| 07 | [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/) |
| 08 | [Threat modeling](../../08-security/01-threat-modeling/), [Encryption and TLS](../../08-security/10-encryption-and-tls/), [Secrets](../../08-security/11-secrets/) |
| 09 | [Long jobs](../../09-background-processing/05-long-jobs/) |
| 11 | [Kubernetes basics](../../11-devops/04-kubernetes-basics/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/), [Kubernetes networking](../../11-devops/07-kubernetes-networking/), [Continuous delivery](../../11-devops/09-continuous-delivery/) |
| 12 | [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/) |
| 13 | [Property-based testing](../../13-testing/09-property-based-testing/), [Coverage and mutation testing](../../13-testing/10-coverage-and-mutation-testing/) |
| 14 | [Disaster recovery](../../14-production-engineering/06-disaster-recovery/), [Incident response](../../14-production-engineering/08-incident-response/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- One of the NestJS projects: [HireHub](../07-hirehub-nestjs/), [DeskFlow](../08-deskflow-nestjs/) or [LearnLoop](../09-learnloop-nestjs/)
- [GymFlow, M2](../06-gymflow-express/milestones.md) if you have never built an authenticator app
- One project with Kubernetes. If this is the first one, read [AskDocs, M1](../11-askdocs-fastapi/milestones.md#m1--four-services-and-one-door)
- 6 vCPU and 12 GB of memory for Docker, and 40 GB of disk
- Node 24, Docker, `kubectl`, `kind`, `helm`, `terraform`, `k6`, `openssl`

## 18. Set up

1. Create an empty repository outside this course, for example `paywave/`.
2. Copy [openapi.yaml](openapi.yaml) and [bank.yaml](bank.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--what-can-go-wrong). It begins with a pen, and not with code.

Use these variable names, because the acceptance tests rely on them:

| Variable | Used by | Meaning | Production | For the acceptance tests |
|---|---|---|---|---|
| `PUBLIC_ORIGIN` | api | Origin for passkeys, and target of the redirect | required | `https://localhost:8443` |
| `OPERATOR_KEY_SHA256`, `BANK_KEY_SHA256` | api | SHA-256 of the two keys, in hex | required, secret | see [acceptance](acceptance/README.md#keys-for-the-tests) |
| `SESSION_SECONDS` | api | Then somebody must sign in again | `900` | `900` |
| `STEP_UP_ABOVE_MINOR` | api | The limit without a confirmation, in cents | `50000` | `50000` |
| `CONFIRMATION_SECONDS` | api | How long a payment waits | `300` | `10` |
| `MFA_LOCK_SECONDS` | api | After five wrong codes | `900` | `5` |
| `RECIPIENT_MISSES_PER_HOUR` | api | Unknown recipients for each customer | `10` | `10` |
| `LEDGER_URL` | api, projector, reconciler | | required | in the cluster |
| `SNAPSHOT_EVERY` | ledger | Events between two snapshots | `100` | `100` |
| `BANK_URL`, `BANK_API_KEY` | reconciler | | required, secret | `http://host.docker.internal:18113`, `fakebank-test-key` |
| `HTTP_TIMEOUT_MS` | reconciler | For one call, everything together | `30000` | `1000` |
| `RETRY_DELAYS_MS` | reconciler | Waiting times between attempts. For payouts, the last one repeats | `1000,10000,60000,600000` | `200,400,800` |
| `VAULT_ADDR` | api, ledger, projector, reconciler | Credentials of the database, and encryption | required | in the cluster |
| `TLS_CERT_FILE`, `TLS_KEY_FILE`, `TLS_CA_FILE` | all | The passport of this service. The files change while it runs | required | in the cluster |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | all | The collector | required | in the cluster |
| `TRACE_KEEP_PERCENT` | collector | Normal traces that are kept | `10` | `100` |
| `CORS_ORIGINS` | api | Origins of the web app | required | `https://localhost:5173` |
| `APP_ENV` | all | `production`, `development` or `test` | `production` | `test` |

There is no `DATABASE_URL` with a password. Until [M6](milestones.md#m6--passports), use one from a Secret. After it, Vault makes a new one every hour.

## 19. Run and test

In your repository, these should work when you are finished:

```bash
make up          # cluster, systems, certificates, services
make test        # your own tests, with properties
make mutation    # Stryker on the rules of the ledger
make seed
make drill       # restore to one exact moment, with a clock
make down
```

Then, from the root of this course repository:

```bash
NODE_EXTRA_CA_CERTS=../paywave/certs/ca.pem \
BASE_URL=https://localhost:8443 RECEIVER_HOST=host.docker.internal \
  npx tsx --test --test-concurrency=1 "16-capstone/13-paywave-nestjs/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables, and for running one milestone at a time.

## 20. When you are done

- You can take any balance, and show line by line how it came to be.
- You can delete all tables for reading during the day, and nobody asks what happened.
- You can say what a thief can do with a password, with a phone, with a pod and with a backup.
- You restored a database to one exact second, and you know how long it took, and what was lost.
- You know three reasons why your next project should *not* use event sourcing.

---

← [FlashCart](../12-flashcart-express/) · [Build it: milestones](milestones.md) →
