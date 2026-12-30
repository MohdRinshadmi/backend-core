# Project 03 — SplitEasy

> Three flatmates share a bill of €100. Somebody pays the extra cent, and your service must always know who.

**Stack:** FastAPI, PostgreSQL, S3-compatible storage · **Level:** Intermediate · **Milestones:** 9

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract |
| [payment-provider.yaml](payment-provider.yaml) | The contract of the payment provider that you call |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished service |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

SplitEasy is the backend of an app for shared expenses. Flatmates enter what they paid, the app says who owes whom, and they settle in cash or by card.

The arithmetic looks like school homework. The difficulty is that it must be right *always*: with odd cents, with parallel requests, when the payment provider hangs, when its message arrives twice, and three months later, when somebody asks "who changed that?".

## 2. A month in flat 3

- Alex buys groceries for €100 and splits them among three. That is €33.34, €33.33 and €33.33, and never €99.99 or €100.01.
- Ben slept away for half of the month. The electricity is split by nights.
- Cleo typed €500 instead of €50. The entry must be corrected, but not disappear without a trace.
- Ben pays Alex by card. His phone loses the connection, and the app tries again. He must not pay twice.
- The payment provider reports "paid" twice, and once *before* it has answered the first request.
- Somebody finds the address of the webhook and sends "Ben has paid €5,000".
- Alex moves out and wants a file with everything that happened.

## 3. Who uses it

| User | Can |
|------|-----|
| Member | See everything in the group, add expenses, settle, invite, export, leave when the balance is zero |
| Owner | Also remove members and void every expense |
| Payment provider | Send signed events |
| Everybody else | Not even find out that a group exists |

## 4. Real-world analogy

**The account book of a club, written in ink.**

Every page has two sides, and they must be equal (**double-entry**). The treasurer never uses an eraser. A mistake gets a second line that cancels the first (**reversal**). The pages are numbered and bound, so nobody can take one out unnoticed (**hash chain**). When a letter says "I have transferred the money", the treasurer first looks at the signature (**webhook signature**), and then checks whether the same letter has come before (**duplicate**).

## 5. Scope

- Groups with invitations, two roles and one currency per group
- Expenses with four kinds of splits, exact to the smallest unit
- A double-entry ledger, balances, and a suggestion for settling with few payments
- Settlements in cash or by card, through a payment provider
- Idempotency keys, signed webhooks, and a check for lost webhooks
- An audit log that shows every later change
- CSV exports as a background job that survives a crash
- Backups with a restore that is really tried

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Exchange rates | One currency per group. Rates bring their own rounding and history |
| Real payments | FakePay is only a contract. You need no account and no money |
| Refresh tokens, login limits | You practise them in [ClinicBook](../01-clinicbook-fastapi/). A token lives one hour here. Write this down as an accepted risk |
| Partial downloads (`Range`) | Subject of DocDrop |
| Editing an expense | Void it and add a new one |
| Holding other people's money | That needs a licence in most countries. PayWave comes closer to it |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | Everything in a group is only for its current members. For others the answer is `404` |
| F2 | An expense is split equally, by exact amounts, by percentages or by weights. The shares always add up to the amount, by a fixed rounding rule |
| F3 | Each expense, void, settlement and refund is one journal entry. Its postings add up to zero. Only an expense that concerns nobody but the payer has no entry |
| F4 | Entries are never changed or deleted. A correction is an opposite entry |
| F5 | A settlement cannot be larger than the debt |
| F6 | A card payment counts only after the provider has reported success |
| F7 | Settlements need an `Idempotency-Key`. One intention is at most one payment, whatever fails in between |
| F8 | Webhooks are accepted only with a valid signature that is at most 5 min old. Repeated and disordered events change nothing |
| F9 | A payment whose webhook got lost is found by asking the provider |
| F10 | Each change writes an audit entry in the same transaction. The entries form a hash chain |
| F11 | An export runs in the background, shows its progress, continues after a crash, and ends in a link that is valid for 15 min |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Money is never a float, not in Python, not in JSON and not in the database.
- The database refuses an entry that is not balanced, even if the code has a bug.
- No database transaction is open while the service waits for the provider.
- The domain code (money, splits, ledger rules) imports neither FastAPI nor SQLAlchemy.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Add an expense | p95 under 100 ms at 100 req/s, spread over 1,000 groups | k6, 5 min |
| Balances of the group with 100,000 entries | p95 under 50 ms at 50 req/s | k6, 5 min |
| Answer to a webhook | p95 under 200 ms at 50 req/s | k6. A slow answer makes the provider send it again |
| Provider does not answer | `503` after at most 10 s | `settlements.test.ts` |
| Export of 100,000 entries | Under 60 s, API and worker each under 256 MB | `exports.test.ts`, `docker stats` |
| Unit tests of the domain | Under 5 s, without I/O | pytest |
| Seed data | 1,000 groups with 20 entries each, and one with 100,000 | Count query |

## 10. Architecture

```mermaid
flowchart LR
  app([App]) --> api[API<br/>2 processes]
  api --> pg[(PostgreSQL<br/>ledger, audit log, jobs)]
  api -->|create payment| pay([FakePay])
  pay -->|signed events| api
  worker[Worker<br/>exports, lost webhooks] --> pg
  worker --> s3[(Object storage<br/>private)]
  worker -->|ask for status| pay
  api -->|download| s3
  backup[Nightly backup] --> pg
```

Inside the service, dependencies point inwards:

```mermaid
flowchart LR
  http[Routers] --> app[Services<br/>transactions, permissions]
  app --> domain[Domain<br/>Money, Split, Entry]
  app --> port{{PaymentProvider<br/>a protocol}}
  adapter[FakePay over HTTP] -.implements.-> port
  fake[In-memory fake<br/>for unit tests] -.implements.-> port
```

## 11. Data model

```mermaid
erDiagram
  GROUPS ||--|{ MEMBERSHIPS : has
  USERS ||--o{ MEMBERSHIPS : "belongs to"
  GROUPS ||--o{ ACCOUNTS : "has, one per person"
  GROUPS ||--o{ EXPENSES : contains
  EXPENSES ||--|{ SHARES : "is split into"
  GROUPS ||--o{ SETTLEMENTS : contains
  GROUPS ||--o{ ENTRIES : records
  ENTRIES ||--|{ POSTINGS : "consists of"
  ACCOUNTS ||--o{ POSTINGS : receives
  GROUPS ||--|{ AUDIT_ENTRIES : logs
  GROUPS ||--o{ EXPORTS : exports
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `groups` | `name`, `currency` | |
| `memberships` | `group_id`, `user_id`, `role`, `left_at` | One current membership per person and group |
| `accounts` | `group_id`, `user_id`, `balance_minor` | One per person and group. `balance_minor` is a copy of the sum of the postings |
| `entries` | `group_id`, `type`, `source_id`, `created_at` | One entry per `(type, source_id)` |
| `postings` | `entry_id`, `account_id`, `amount_minor` | Not zero. **The postings of an entry add up to zero at commit.** The account belongs to the same group |
| `expenses`, `shares` | `amount_minor`, `status`, `created_by` | Amounts are `bigint` and positive |
| `settlements` | `status`, `provider_payment_id`, `method` | Provider ID is unique |
| `webhook_events` | `webhook_id`, `received_at`, `result` | `webhook_id` is unique |
| `idempotency_keys` | `user_id`, `key`, `fingerprint`, `settlement_id`, `response` | `(user_id, key)` is unique |
| `audit_entries` | `group_id`, `seq`, `prev_hash`, `hash`, `record` | `(group_id, seq)` is unique. The application's database role cannot `UPDATE` or `DELETE` |
| `exports` | `state`, `last_entry`, `cursor`, `rows_done`, `lease_until` | |

## 12. Important sequences

### A card payment

```mermaid
sequenceDiagram
  participant B as Ben's app
  participant API
  participant DB as PostgreSQL
  participant P as FakePay
  B->>API: POST settlements (Idempotency-Key: k1)
  API->>DB: key k1 and settlement 7 "pending", COMMIT
  API->>P: create payment (key: settlement 7)
  P--xAPI: no answer
  API->>P: again, with the same key
  P-->>API: pay_1, checkout_url
  API->>DB: store pay_1 and the answer for k1, COMMIT
  API-->>B: 201 pending, checkout_url
  B->>P: enters the card
  P->>API: payment.succeeded, signed
  API->>DB: event, "succeeded", entry, audit, COMMIT
  API-->>P: 200
```

### States of a settlement

```mermaid
stateDiagram-v2
  [*] --> pending: card
  [*] --> succeeded: cash
  pending --> succeeded: payment.succeeded / entry
  pending --> failed: payment.failed
  pending --> refunded: payment.refunded came first
  succeeded --> refunded: payment.refunded / opposite entry
```

Everything that is not an arrow changes nothing.

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml). All paths without a slash in front are below `/groups/{group_id}`.

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `POST /auth/login`, `GET /me` | everybody, signed in | Accounts |
| `GET`, `POST /groups`, `GET /groups/{id}` | signed in, member | Groups |
| `POST invitations`, `POST /invitations/accept` | member, signed in | Join |
| `DELETE members/{user_id}` | oneself, owner | Leave, remove |
| `GET`, `POST expenses`, `GET expenses/{id}` | member | Expenses |
| `POST expenses/{id}/void` | who added it, owner | Correct a mistake |
| `GET ledger`, `GET balances` | member | Entries, who owes whom |
| `GET`, `POST settlements`, `GET settlements/{id}` | member | Pay back |
| `POST /webhooks/payments` | provider | Events |
| `GET audit-log` | member | Who did what |
| `POST exports`, `GET exports/{id}` | member | CSV |
| `GET /downloads/exports/{id}` | who has the signed link | The file |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | operations | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| Reading or changing another group | Membership is part of every query. An ID from another group in your own group's path gives `404` |
| Forged payment messages | Signature over the raw bytes, constant-time comparison, 5 min tolerance |
| Repeated valid messages | Unique `webhook-id`, and states that allow each step once |
| Leaked webhook secret | Two secrets are valid during a change, so replacing one loses no event |
| Charging somebody else | Only the payer can start a card payment |
| Changing history | Append-only role, hash chain, and the latest hash stored in a second place |
| Formulas in the CSV file | A `'` in front of texts that start with `=`, `+`, `-`, `@`, tab or carriage return |
| Shared export links | HMAC over ID and expiry, 15 min. The link works for whoever has it. This is a trade-off for your threat model |
| Data in logs | No names, descriptions, amounts with names, tokens or signatures |

## 15. Infrastructure

Docker Compose with PostgreSQL, SeaweedFS, Prometheus and Grafana, and your own small FakePay for development. Versions are in the [baseline](../BASELINE.md#1-versions). There is no Redis, because nothing here needs it. No cloud account and no payment account is needed.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01, 03 | [Idempotency](../../01-http-fundamentals/16-idempotency/), [REST](../../03-api-development/01-rest/), [Webhooks](../../03-api-development/10-webhooks/) |
| 04 | [Relational modeling](../../04-databases/01-relational-modeling/), [Transactions](../../04-databases/05-transactions-and-acid/), [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Backups](../../04-databases/11-backups-and-operations/) |
| 06 | [Layers and ports](../../06-backend-architecture/01-layers-and-ports/), [Domain-driven design](../../06-backend-architecture/02-domain-driven-design/) |
| 07, 08 | [Memory and streams](../../07-performance-scalability/04-memory-and-streams/), [Broken access control](../../08-security/08-broken-access-control/), [Secrets](../../08-security/11-secrets/) |
| 09, 10 | [Long jobs](../../09-background-processing/05-long-jobs/), [Downloads](../../10-search-file-handling/04-downloads/) |
| 11 | [Continuous integration](../../11-devops/08-continuous-integration/) |
| 13 | [Strategy](../../13-testing/01-testing-strategy/), [Unit tests](../../13-testing/02-unit-tests/), [Test doubles](../../13-testing/03-test-doubles/), [Property-based testing](../../13-testing/09-property-based-testing/), [Mutation testing](../../13-testing/10-coverage-and-mutation-testing/) |
| 15 | [Git internals](../../15-development-workflow/01-git-internals/), [Bisect](../../15-development-workflow/03-merge-rebase-and-bisect/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Python 3.13 or newer, [uv](https://docs.astral.sh/uv/), Docker with Compose, Git
- Node 22.18 or newer, only to run the acceptance tests
- FastAPI, `async`/`await` and SQL transactions

## 18. Set up

1. Create an empty repository outside this course, for example `spliteasy/`.
2. Copy [openapi.yaml](openapi.yaml) and [payment-provider.yaml](payment-provider.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--foundation-groups-and-access). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL` | PostgreSQL | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `JWT_SIGNING_KEY` | Key for access tokens | required, secret | any test key |
| `PAYMENT_PROVIDER_URL` | FakePay | required | `http://127.0.0.1:18100`, see [acceptance/README.md](acceptance/README.md) |
| `PAYMENT_API_KEY` | Sent to FakePay | required, secret | `test-payment-api-key` |
| `PAYMENT_WEBHOOK_SECRETS` | One or two secrets, separated by a space | required, secret | the two in [acceptance/README.md](acceptance/README.md) |
| `RECONCILE_AFTER_SECONDS` | Age at which a pending payment is checked | `900` | `5` |
| `EXPORT_SIGNING_KEY` | Key for download links | required, secret | any test key |
| `EXPORT_URL_TTL_SECONDS` | Life of a download link | `900` | `5` |
| `S3_ENDPOINT_URL`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Object storage | required, keys secret | SeaweedFS |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including the worker
uv run pytest                     # your own tests
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8000 npx tsx --test "16-capstone/03-spliteasy-fastapi/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables and for running one milestone at a time.

## 20. When you are done

- You can take any balance and show the entries that explain it, down to the last cent.
- You can pull the network cable at any point of a payment, and say what happens next.
- You can change one letter in the audit log with SQL, and your own check finds the place.
- You have restored a backup, and proved that the restored ledger is right.

---

← [PantryPal](../02-pantrypal-fastapi/) · [Build it: milestones](milestones.md) →
