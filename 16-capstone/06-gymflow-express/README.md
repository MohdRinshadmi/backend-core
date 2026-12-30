# Project 06 — GymFlow

> Taking money once is a request. Taking money every month, from thousands of people, exactly once, while servers restart and clocks change, is a backend.

**Stack:** Express 5, TypeScript, PostgreSQL, Redis · **Level:** Intermediate · **Milestones:** 9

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

GymFlow is the software behind a gym. Members sign in with a browser, pay monthly, book classes, wait for a place in full classes, and open the door with a QR code. Staff plan classes, manage members and set up the doors.

Three things make it hard. A browser session attracts attacks that an API token does not know. Billing has to happen by itself, at the right time, exactly once. And a free place must go to the right person, although everybody presses at the same moment.

## 2. A day with GymFlow

- It is 06:00 on 1 March. Three workers wake up and want to charge the same 4,000 members. Last month had 28 days.
- A member with a subscription since 31 January asks when the next payment is due.
- The payment provider says nothing for ten seconds. Has the card been charged?
- A card has expired. The member should have some days to repair it, and should not be locked out of the gym at once.
- The spinning class is full. Somebody cancels, and in the same second, a person who has not waited presses "Book".
- A member sends a photo of the QR code to five friends.
- Another website contains a hidden form that sends "cancel my membership" to GymFlow.
- A staff member uses the same password as on a site that was hacked last week.
- You want to try a new waitlist in one gym, and be able to turn it off in ten seconds.

## 3. Who uses it

| User | Signs in with | Can |
|------|---------------|-----|
| Member | Email and password, in a browser | Buy a membership, book classes, open the door |
| Staff | The same, and a second factor | Plans, passes, classes, devices, and all members of their own gym |
| Door device | A key of its own | Check codes at one gym |
| Operator of GymFlow | The operator key | Feature flags |
| Payment provider | A signature | Report what happened to a payment |

## 4. Real-world analogy

**The front desk of a gym.**

At the entrance you leave your ID card and get a numbered wristband. The band says nothing about you, and only the desk knows who number 214 is. If you lose it, the desk cancels the number (**session**). For the safe in the office, staff need the band *and* a key from their pocket (**MFA**).

On the wall hangs a list of who pays on which day. Three colleagues may look at it in the morning, but whoever collects the money signs in the box for this month first, and a box has room for one signature (**unique key**). If the bank does not answer, nobody collects a second time. They ask the bank (**reconciliation**).

For a full class there is a queue. A free place goes to the first person in the queue, and not to the one who happens to walk by (**waitlist**).

## 5. Scope

- Gyms with staff and members, each gym separated from the others
- Sessions in a cookie, with protection against CSRF, session fixation and foreign origins
- A second factor for staff, with recovery codes
- Plans and subscriptions that renew every month, in the time zone of the gym
- Payments with a provider, signed webhooks, failed cards and several attempts
- A billing schedule that runs on several workers and catches up after a break
- Classes with a fair waitlist
- Check-in with a code that works once, for door devices with their own keys
- Feature flags with a percentage, a target gym and a kill switch

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Real payments | FakePay is only a contract. You need no account and no money |
| Card numbers | They never reach you. The provider gives you a token, and this keeps most rules for card data away from you |
| Taxes, discounts, changing the plan in the middle of a month | Rules of a country and of a shop, and no new backend problem |
| Limits for login attempts | Practised in [ClinicBook](../01-clinicbook-fastapi/) and [ParcelTrack](../04-parceltrack-express/). In production, the login needs them |
| More staff accounts, password reset, emails | More routes, but no new problem |
| Passkeys | The better second factor. A good topic for an ADR |
| A web app | One login page is enough to practise a `Content-Security-Policy` |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | Anybody can open a gym with a first staff account. Members create an account in one gym |
| F2 | A session has a new ID after each login. It ends by logout, on all servers, after 30 min without a request, and after 12 h |
| F3 | No other website can act for a member or read their data |
| F4 | Staff can do nothing without a second factor. Each code works once |
| F5 | A member has at most one subscription, and is charged once, also after a double click |
| F6 | Renewals are due at 06:00 in the gym's time zone, on the day of the month on which the subscription began |
| F7 | Each period has exactly one invoice, without gaps and overlaps, no matter how many workers run or how long they were off |
| F8 | A failed renewal is tried again after pauses. The member can still enter, but not book. After the last attempt, the subscription ends |
| F9 | A payment with an unknown result is never started a second time |
| F10 | A class never has more people than places. A free place goes to the person who has waited longest |
| F11 | A check-in code lives for 30 s and opens the door once |
| F12 | A feature flag can be turned off everywhere within 10 s |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Two API instances and three workers. Each may stop at any moment.
- The time of an instance decides nothing alone. The database prevents double work.
- If the provider is down, everything works except buying and renewing. Renewals follow later.
- If the flag store cannot be read, the last known rules stay valid. Without any rules, all flags are off.
- Time is stored in UTC, and rules are calculated in the time zone of the gym.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Check-in at the door | p95 under 100 ms at 50 req/s | k6, 5 min |
| Reading the session | adds under 5 ms at p95 | k6 against `GET /me/membership`, with and without the session lookup |
| 200 bookings for one class with 20 places | All answered within 2 s, 20 booked, 180 on the waitlist | Script with parallel requests |
| 5,000 renewals due at 06:00, 3 workers | All charged within 5 min, none twice | Seed script and the fake provider (50 ms per answer) |
| Finding due subscriptions among 200,000 | p95 under 20 ms | `EXPLAIN (ANALYZE, BUFFERS)` |
| Evaluating a feature flag | under 0.1 ms, no network call | Benchmark |
| Kill switch | Valid on every instance within 10 s | `feature-flags.test.ts` with `BASE_URL_2` |
| Seed data | 50 gyms, 200,000 members, 1,000,000 bookings | Count query |

## 10. Architecture

```mermaid
flowchart LR
  browser([Browser]) -->|cookie and CSRF token| lb[nginx]
  door([Door device]) -->|API key| lb
  lb --> api[API<br/>two instances]
  api --> redis[(Redis<br/>sessions)]
  api --> pg[(PostgreSQL<br/>everything else)]
  worker[Worker<br/>three instances] -->|what is due?| pg
  api -->|first payment| pay[[FakePay]]
  worker -->|renewals| pay
  pay -->|signed events| lb
```

PostgreSQL is the calendar *and* the lock. Every worker asks it once a minute what is due. There is no leader, and no scheduler that remembers something in its memory.

## 11. Data model

```mermaid
erDiagram
  GYMS ||--|{ USERS : has
  USERS ||--o| TOTP_SECRETS : has
  USERS ||--o{ RECOVERY_CODES : has
  GYMS ||--o{ PLANS : sells
  PLANS ||--o{ SUBSCRIPTIONS : "is bought as"
  USERS ||--o{ SUBSCRIPTIONS : pays
  SUBSCRIPTIONS ||--|{ INVOICES : "has one per period"
  INVOICES ||--|{ PAYMENT_ATTEMPTS : has
  GYMS ||--o{ CLASSES : offers
  CLASSES ||--o{ BOOKINGS : has
  USERS ||--o{ BOOKINGS : makes
  GYMS ||--o{ DEVICES : owns
  DEVICES ||--o{ CHECK_INS : records
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `users` | `gym_id`, `role`, `email`, `password_hash` | Email is unique without regard to case |
| `totp_secrets` | `user_id`, `secret_encrypted`, `confirmed_at`, `last_used_step`, `failed_count`, `locked_until` | |
| `recovery_codes` | `user_id`, `code_hash`, `used_at` | |
| `passes` | `member_id`, `valid_until` | |
| `plans` | `gym_id`, `price_minor`, `currency`, `interval`, `archived_at` | The price is never changed |
| `subscriptions` | `member_id`, `plan_id`, `status`, `anchor_on`, `period_no`, `current_period_end`, `payment_method_token` | One per member that is not `cancelled` |
| `invoices` | `subscription_id`, `period_start`, `period_end`, `status`, `next_attempt_at` | `(subscription_id, period_start)` is unique. At most one `open` invoice per subscription |
| `payment_attempts` | `id`, `invoice_id`, `payment_id`, `status`, `failure_code` | At most one undecided or successful attempt per invoice |
| `webhook_events` | `webhook_id`, `body` | `webhook_id` is unique |
| `classes` | `gym_id`, `starts_at`, `capacity`, `status` | |
| `bookings` | `class_id`, `member_id`, `status`, `promotion`, `offer_expires_at` | One per class and member that is `booked`, `offered` or `waitlisted` |
| `devices` | `gym_id`, `key_hash`, `revoked_at` | |
| `check_ins` | `device_id`, `member_id`, `code_id` | `code_id` is unique |
| `flags`, `flag_changes` | `key`, rules, `expires_on` | A change and its record are written together |
| `idempotency_keys` | `caller`, `key`, `fingerprint`, `response` | `(caller, key)` is unique |

Sessions are only in Redis.

## 12. Important sequences

### Signing in

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant R as Redis
  B->>A: GET /auth/session
  A->>R: new anonymous session a1
  A-->>B: cookie a1, CSRF token t1
  B->>A: POST /auth/login (cookie a1, token t1)
  A->>R: delete a1, create b2 with the user
  A-->>B: cookie b2, CSRF token t2, mfa "code_required"
  B->>A: POST /auth/mfa/verify (cookie b2, token t2)
  A->>R: delete b2, create c3 with mfa "done"
  A-->>B: cookie c3, CSRF token t3
```

### A renewal

```mermaid
sequenceDiagram
  participant W1 as Worker 1
  participant W2 as Worker 2
  participant DB as PostgreSQL
  participant P as FakePay
  participant A as API
  W1->>DB: due? Lock, create invoice and attempt, COMMIT
  W2->>DB: due? Skips the locked row
  W1->>P: POST /v1/payments (key = attempt ID)
  P-->>W1: 201 pending
  P->>A: payment.succeeded
  A->>DB: invoice paid
  Note over W1,P: No answer? The attempt stays undecided, and a worker asks again with the same key
```

### The life of a subscription

```mermaid
stateDiagram-v2
  [*] --> pending: bought
  pending --> active: first payment succeeded
  pending --> cancelled: first payment failed
  active --> active: renewed
  active --> past_due: renewal failed
  past_due --> active: a later attempt succeeded
  past_due --> cancelled: last attempt failed, or the member cancels
  active --> cancelled: end of the period after a cancellation, or refund
  cancelled --> [*]
```

A refund ends a subscription in every state.

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `GET /login`, `GET /auth/session`, `POST /auth/login`, `/logout`, `/logout-all`, `PUT /auth/password` | browser | Sessions |
| `POST /auth/mfa/totp`, `/totp/confirm`, `/verify` | staff | Second factor |
| `POST /gyms`, `GET /gyms/{id}`, `POST /gyms/{id}/members`, `GET /gyms/{id}/plans` | everybody | Joining |
| `GET /members`, `POST /passes`, `GET /me/membership` | staff, member | Who may come in |
| `POST`, `DELETE /plans`, `GET /plans/{id}/billing-dates` | staff, everybody | Plans |
| `/subscriptions`, `/{id}/cancel`, `/resume`, `/payment-method`, `/invoices` | member, staff | Memberships |
| `POST /webhooks/payments` | provider | Results of payments |
| `/classes`, `/classes/{id}/bookings`, `/bookings/{id}`, `/accept`, `GET /me/bookings` | staff, member | Classes and waitlist |
| `/devices`, `POST /me/check-in-code`, `/check-ins` | staff, member, door | The door |
| `/flags`, `/flags/{key}/changes`, `GET /me/flags` | operator, browser | Feature flags |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | none | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| Another website sends requests with the member's cookie | `SameSite=Lax`, a CSRF token for each session, and a check of `Origin`. No `GET` changes anything |
| An attacker sets a session ID before the login | A new ID after every change of rights. Unknown IDs are never accepted |
| A stolen session | `HttpOnly`, `Secure`, two time limits, "sign out everywhere" |
| A script in the login page | A nonce-based `Content-Security-Policy` without `unsafe-inline` |
| A stolen staff password | Second factor. Five wrong codes lock it, counted for the account and not for the session |
| A code that somebody read over a shoulder | Each TOTP step works once |
| A copied database | Passwords with Argon2id, TOTP secrets encrypted with a key outside the database, device keys and recovery codes only as hashes |
| Forged or repeated events about money | Signature over the raw bytes, 5 min tolerance, each event once, amount compared |
| A photo of a QR code | 30 s, once, and a pause before the same person can enter again |
| A door device from the internet auction | Its key can only check codes of one gym, and can be revoked |
| Reading data of another gym | Every query contains the gym. Others get `404` |

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, nginx, two API containers, three workers, Prometheus and Grafana. Versions are in the [baseline](../BASELINE.md#1-versions). No account at a payment provider is needed.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [Cookies](../../01-http-fundamentals/10-cookies/), [Sessions](../../01-http-fundamentals/11-sessions/), [Idempotency](../../01-http-fundamentals/16-idempotency/) |
| 02 | [Password hashing](../../02-authentication-authorization/02-password-hashing/), [Sessions vs tokens](../../02-authentication-authorization/03-sessions-vs-tokens/), [MFA and passkeys](../../02-authentication-authorization/08-mfa-and-passkeys/), [Service authentication](../../02-authentication-authorization/10-service-authentication/) |
| 03 | [Webhooks](../../03-api-development/10-webhooks/) |
| 04 | [Isolation and locking](../../04-databases/06-isolation-and-locking/) |
| 08 | [CSP](../../08-security/04-csp-and-security-headers/), [CORS](../../08-security/05-cors/), [CSRF](../../08-security/06-csrf/) |
| 09 | [Scheduling and cron](../../09-background-processing/06-scheduling-and-cron/), [Retries](../../09-background-processing/04-retries-and-dead-letters/) |
| 14 | [Feature flags](../../14-production-engineering/02-feature-flags/) |
| 15 | [Branching strategies](../../15-development-workflow/02-branching-strategies/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Node.js in the version of the [baseline](../BASELINE.md#1-versions), Docker with Compose, Git
- TypeScript and `async`/`await`
- SQL transactions, `SELECT … FOR UPDATE`, and unique indexes with a `WHERE`
- An authenticator app on your phone, to try the second factor yourself

## 18. Set up

1. Create an empty repository outside this course, for example `gymflow/`.
2. Copy [openapi.yaml](openapi.yaml) and [payment-provider.yaml](payment-provider.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--foundation-and-sessions). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL`, `REDIS_URL` | PostgreSQL and Redis | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `PUBLIC_BASE_URL` | Your own origin | required | `http://localhost:8080` |
| `CORS_ORIGINS` | Other origins that may use the API | empty | `http://localhost:5173` |
| `SESSION_IDLE_SECONDS` | End of a session without requests | `1800` | `1800`, once `3` |
| `SESSION_ABSOLUTE_SECONDS` | End of every session | `43200` | `43200`, once `8` |
| `MFA_ENCRYPTION_KEY` | Encrypts TOTP secrets | required, secret | any test key |
| `MFA_LOCK_SECONDS` | Pause after five wrong codes | `900` | `3` |
| `PAYMENT_PROVIDER_URL` | FakePay | required | `http://127.0.0.1:18106`, see [acceptance/README.md](acceptance/README.md#the-payment-provider) |
| `PAYMENT_API_KEY` | Your key at FakePay | required, secret | `test-payment-api-key` |
| `PAYMENT_WEBHOOK_SECRETS` | One or more secrets, separated by spaces | required, secret | see [acceptance/README.md](acceptance/README.md#the-payment-provider) |
| `PAYMENT_TIMEOUT_MS` | Patience for one answer of FakePay | `10000` | `1000` |
| `RECONCILE_AFTER_SECONDS` | When to ask about an undecided payment | `900` | `3` |
| `BILLING_TICK_SECONDS` | How often a worker looks for due work | `60` | `1` |
| `BILLING_DAY_SECONDS` | Length of a period with the interval `day` | `86400` | `5` |
| `DUNNING_DELAYS_SECONDS` | Pauses before the next attempts | `86400,259200,432000` | `2,2` |
| `OFFER_TTL_SECONDS` | Life of an offered place | `900` | `3` |
| `CHECK_IN_SIGNING_KEY` | Signs check-in codes | required, secret | any test key |
| `CHECK_IN_CODE_TTL_SECONDS` | Life of a check-in code | `30` | `3` |
| `CHECK_IN_COOLDOWN_SECONDS` | Pause before the same person can enter again | `300` | `3` |
| `FLAG_REFRESH_SECONDS` | How often an instance reads the flags | `5` | `5` |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including two APIs and three workers
npm test                          # your own tests
npm run create-operator-key       # prints the key for feature flags once
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 OPERATOR_API_KEY=… npx tsx --test "16-capstone/06-gymflow-express/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables and for running one milestone at a time.

## 20. When you are done

- You can start three workers, stop all of them for a day, start them again, and show that every member was charged once for every period.
- You can explain what happens to a member who joined on 31 January, in a leap year, in New York, in the night when the clocks change.
- You can write an attacking website for your own service, and show which line stops it.
- You can release an unfinished feature, turn it on for one gym, and turn it off again without a deployment.

---

← [DocDrop](../05-docdrop-express/) · [Build it: milestones](milestones.md) →
