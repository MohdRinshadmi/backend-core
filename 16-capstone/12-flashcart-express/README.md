# Project 12 — FlashCart

> 5,000 pairs of shoes. 100,000 people. 12:00:00. At 12:00:04, every pair is gone. How many did you sell: 5,000, or 5,003?

**Stack:** Express 5, TypeScript, PostgreSQL, Redis, Redpanda, Kubernetes, OpenTelemetry · **Level:** Advanced · **Milestones:** 10

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract of the gateway |
| [asyncapi.yaml](asyncapi.yaml) | The messages between the services |
| [payment-provider.yaml](payment-provider.yaml) | The bank that you call. The tests play it |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished cluster |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

FlashCart sells a small number of things to a large number of people, in a few seconds.

Three things make it hard. All of these people ask for the *same* row. The goods are in one system and the money is in another one, and no transaction can hold both. And there are always more people than you can serve, so you must decide who waits, who hears "no", and how to say it cheaply.

The number that counts is not requests per second. It is this line, after every crash: `available + reserved + sold = total`, and every sold piece was paid exactly once.

## 2. A day with FlashCart

- At 11:59, 100,000 people press F5.
- Ten tabs of one person order at the same moment. The limit is two pairs.
- Three pieces are left. A customer wants two, and the counter has them in two different places.
- Redis restarts in the middle of the sale, and has forgotten everything.
- The bank takes the money, and the connection breaks before its answer.
- The bank takes the money *after* the order was cancelled.
- The bank answers in 30 seconds instead of 300 ms. Then it does not answer at all.
- A message comes three times. Another one is not even JSON.
- A deployment. In the middle of the sale. Somebody was sure that it was fine.

## 3. Who uses it

| User | Can |
|------|-----|
| Visitor | Look at products and sales |
| Customer | Stand in line, buy, look at their orders. Their accounts are in the identity service of the shop, which exists already |
| Operator | Add products, plan sales, see where every piece is, repair messages |

## 4. Real-world analogy

**A bakery on Sunday morning.**

There are 50 rolls. A machine at the door gives out **numbers**, and five people may stand in the shop at a time (**waiting room**). If the pavement is full, somebody says at the door: "Come back in ten minutes." This is not nice, but it is nicer than standing for an hour and getting nothing (**load shedding**).

When you order, the assistant puts two rolls into a bag with your name (**reservation**). Nobody else can have them now. Then you look for your purse. If you do not find it within ten minutes, the bag goes back to the shelf (**expiry**).

Card payments go through a small terminal. Sometimes it says "please wait" for ever. After the third time, the assistant puts up a sign: "Cash only" (**circuit breaker**). They do not let every customer find this out again.

And if your card was charged, but the shop is closed now, you get your money back (**compensation**). Nobody can undo the past. But you can do the opposite.

## 5. Scope

- Products, sales with a stock of their own, and a limit for each customer
- A waiting room with a steady rate
- Reservations that are never given twice, with Redis for speed and PostgreSQL for the truth
- A saga: reserve, pay, confirm, send. And backwards
- An outbox, Redpanda, consumers that can see a message twice, dead letters
- A circuit breaker, bulkheads, time limits, load shedding
- Contract tests between services
- Tracing, an SLO with alarms, load, chaos, and a capacity plan

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Carts with several products | One product in one sale has all of the hard parts. With a cart, you reserve in a loop |
| Accounts and login | Practised in [GymFlow](../06-gymflow-express/) and [HireHub](../07-hirehub-nestjs/). Here you check tokens of somebody else |
| Cancelling by the customer, and returns | The same way back that the saga has already |
| Signed webhooks from the bank | Practised in [SplitEasy](../03-spliteasy-fastapi/) and GymFlow. This bank answers directly, and that has its own traps |
| Bots | A real sale needs protection from them. A limit for each account is only the beginning. Say this in an interview |
| A web page | Use the API |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | Customers buy only while a sale is live, only with an admitted ticket, and never more than the limit |
| F2 | Exactly as many pieces are reserved as there are, whatever happens at the same time |
| F3 | An order gets its whole quantity or nothing. "Sold out" is only said when it is true |
| F4 | The answer to an order comes when the goods are reserved. The bank is asked afterwards |
| F5 | An unpaid reservation ends by itself, and the goods can be bought again |
| F6 | The money is taken once. If it was taken for nothing, it goes back |
| F7 | A lost answer, a second click or a repeated message never makes a second order |
| F8 | If Redis loses its data, the sale goes on, and nothing is sold twice |
| F9 | While the bank is down, nobody can reserve goods that they cannot pay |
| F10 | People are admitted in their order, at a steady rate. If the waiting room is full, they hear it at once |
| F11 | A broken message never stops the ones behind it. Operators can see it and send it again |
| F12 | An operator sees each step of each order |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), with [section 11](../BASELINE.md#11-advanced-projects-only), and:

- Five services, and each one has its own database (in one PostgreSQL server) and its own user. Nobody reads the tables of somebody else.
- Only the gateway can be reached from outside. Behind it, every call has a token that is valid for one minute and for one service.
- Every call to another system has a time limit for connecting and for everything together.
- Each service runs with at least two copies.
- When Redpanda is away, orders are still accepted. When the bank is away, the shop is still open for looking.
- No address, no card token and no name of a customer appears in logs, traces or dead letters.

### The promise

| | |
|---|---|
| **SLI** | Part of `POST /orders` that is good: answered in under 300 ms, and no `5xx`. A `409 sold_out` is good. A `503` is bad, whatever the reason is |
| **SLO** | 99.9% in 28 days. The budget is 40 minutes without any order |
| **Second promise** | 99% of orders are confirmed or cancelled within 60 seconds |

`waiting_room_full` is not part of it, because it belongs to another route. It has its own graph.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets), but with **6 vCPU and 12 GB** for Docker, because ten systems share them.

| Requirement | Target | Measurement |
|---|---|---|
| `POST /orders`, 2,000 req/s, 5,000 pieces, most answers are "sold out" | p99 under 300 ms | k6, 5 min |
| Orders that are accepted, 200/s | p99 under 300 ms, and 99% are final within 60 s | k6, 5 min |
| `GET /sales/{sale_id}` at 2,000 req/s, at the same time | p95 under 100 ms | k6 |
| Questions to the stock module of `inventory`, without HTTP | 20,000/s with two processes, Redis under 70% of one CPU | A small script with autocannon or a loop |
| One bank with 300 ms more | The same p99 for `POST /orders` | Chaos experiment |
| Stock after a loss of Redis | right again within 5 s | `reservations.test.ts` with `REDIS_WIPE_CMD` |
| Deployment at 100 req/s | 0 failed requests | `resilience.test.ts` |
| HPA | 2 → 6 copies and back within 10 min | `docs/perf/` |
| Seed data | 100,000 orders, 200 products, 50 old sales | Count query |

If 2,000 per second is too much for your machine, find out *what* is full first. This is the capacity plan of [M10](milestones.md#m10--the-sale), and more interesting than the number.

## 10. Architecture

```mermaid
flowchart LR
  c([Customers]) --> gw[gateway<br/>tokens, limits, waiting room, shedding]
  subgraph cluster [kind cluster]
    gw --> ord[orders<br/>the saga]
    gw --> inv[inventory<br/>products, sales, stock]
    ord -->|reserve| inv
    inv --> redis[(Redis<br/>fast counter)]
    gw --> redis
    ord <-->|commands, replies| rp[[Redpanda]]
    rp <--> inv
    rp <--> pay[payments<br/>circuit breaker]
    rp <--> ship[shipping]
    ord & inv & pay & ship --> pg[(PostgreSQL<br/>one database for each)]
  end
  pay --> bank([FakePay])
```

| Service | Owns | Why it is a service of its own |
|---------|------|--------------------------------|
| `gateway` | Nothing. Tickets are in Redis | It must say "no" before anything expensive happens |
| `orders` | Orders and the state of each saga | It decides what happens next. Nobody else does |
| `inventory` | Products, sales, reservations | It has a hundred times more reads than all others |
| `payments` | Every attempt to take or return money | It holds the key of the bank, and the bank is slow |
| `shipping` | Shipments | It is boring, and it shows that a new consumer needs no change in `orders` |

In a real company, one team with one sale would build one service. Write in an ADR why you would, too, and what must happen before you split it.

### Two numbers for the stock

| | Redis | PostgreSQL |
|---|---|---|
| Question | "Is one left?" | "Who has which piece?" |
| Speed | 0.2 ms, thousands of people at once | One transaction for each success |
| May forget | yes | never |
| If they differ | is corrected | is right |

Redis says "no" to 95,000 people. PostgreSQL only sees the 5,000 who heard "yes", and writes down their reservation **before** they hear it.

## 11. Data model

```mermaid
erDiagram
  PRODUCTS ||--o{ SALES : "is sold in"
  SALES ||--o{ RESERVATIONS : has
  ORDERS ||--|{ SAGA_STEPS : has
  ORDERS ||--o{ OUTBOX : writes
  PAYMENTS ||--|{ PAYMENT_ATTEMPTS : has
```

| Database | Table | Important columns | What the database must guarantee |
|----------|-------|-------------------|----------------------------------|
| inventory | `sales` | `quantity`, `limit_per_customer`, `starts_at`, `ends_at`, `stock_epoch` | `quantity > 0`, end after start |
| | `reservations` | `order_id`, `sale_id`, `customer_id`, `quantity`, `status` | One for each order |
| orders | `orders` | `customer_id`, `status`, `expires_at`, `idempotency_key`, `request_hash` | `UNIQUE (customer_id, idempotency_key)`. A final status never changes |
| | `saga_steps` | `order_id`, `name`, `status`, `error` | One of each name for an order |
| payments | `payments` | `order_id`, `state`, `give_up_at`, `provider_id` | One for each order |
| shipping | `shipments` | `order_id`, `tracking_code` | One for each order |
| each | `outbox` | `id`, `topic`, `key`, `payload`, `sent_at` | |
| each | `processed_messages` | `consumer`, `message_id` | Primary key of both |

What is `stock_epoch`? Think about F8 first. [M2](milestones.md#m2--exactly-ten) asks for it.

## 12. Important sequences

### Buying

```mermaid
sequenceDiagram
  participant C as Customer
  participant G as gateway
  participant O as orders
  participant I as inventory
  participant R as Redis
  participant K as Redpanda
  C->>G: POST /orders, key, ticket
  G->>G: too much at once? token, rate, ticket
  G->>O: order
  O->>O: save the intent
  O->>I: reserve for this order, 200 ms at most
  I->>R: Lua: limit, parts, counter
  R-->>I: yes, epoch 7
  I->>I: save the reservation, if 7 is still the epoch
  I-->>O: reserved
  O->>O: order pending + command "charge" in the outbox
  O-->>C: 202
  O->>K: charge
```

### The way forward, and the way back

```mermaid
stateDiagram-v2
  [*] --> reserved
  reserved --> confirmed: payment.succeeded
  reserved --> cancelled: payment.declined
  reserved --> cancelled: expires_at is over
  confirmed --> done: stock.commit, shipment.create
  cancelled --> done: stock.release
  cancelled --> refunding: nobody knows whether the bank has taken the money
  refunding --> done: payment.refunded
```

### The moment that decides

`expires_at` is 12:10:00. At 12:09:59.9, the bank takes the money. At 12:10:00.1, `orders` hears about it. Which of the two transactions wins, and what must the other one do? There are two right answers, and many wrong ones. `saga.test.ts` tries twelve of these moments.

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `GET /products`, `GET /products/{product_id}`, `GET /sales/{sale_id}` | everybody | Looking |
| `POST /sales/{sale_id}/tickets`, `GET /tickets/{ticket_id}` | customer | Standing in line |
| `POST /orders`, `GET /orders`, `GET /orders/{order_id}` | customer | Buying |
| `POST /operations/products`, `POST /operations/sales` | operator | Planning |
| `GET /operations/sales/{sale_id}/stock`, `GET /operations/orders/{order_id}/saga` | operator | Seeing the truth |
| `GET /operations/dead-letters`, `POST /operations/dead-letters/{dead_letter_id}/replay` | operator | Repair |
| `GET /healthz`, `GET /readyz`, `GET /version` | nobody | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| Forged or foreign tokens | `ES256` only, from your configuration. Issuer, audience and end are checked. The gateway needs no private key of anybody else |
| Somebody talks to `orders` directly, with a header "I am Sam" | Network policies, and signed tokens between the services. A header alone is never believed |
| Passing the line | A ticket belongs to a customer and a sale, and is checked at every order |
| More than the limit | Checked in the same atomic step as the stock |
| Watching how many pieces are left | Only `live` or `sold_out`. Competitors love numbers |
| Money twice | A key for the bank that depends only on the order |
| Card tokens and addresses in topics | Short time to live for topics with commands, no content in dead letters, and access for each service only to its topics |
| Flooding | Limits for each customer and address, a small body, and a hard limit for orders at the same time |

## 15. Infrastructure

A kind cluster with five services of your own, and with PostgreSQL, Redis, Redpanda with its HTTP proxy, Envoy Gateway, the OpenTelemetry Collector, Tempo, Loki, Prometheus, Grafana and Chaos Mesh. Versions are in the [baseline](../BASELINE.md#1-versions). In addition: Envoy Gateway 1.10.1, as in [AskDocs](../11-askdocs-fastapi/). No cloud account is needed.

| Address on your machine | System |
|---|---|
| `http://localhost:8080` | Envoy, and behind it only `gateway` |
| `http://localhost:18082` | HTTP proxy of Redpanda. Only in the test cluster |
| `http://localhost:9090`, `:3000`, `:3100`, `:3200` | Prometheus, Grafana, Loki, Tempo |

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [Idempotency](../../01-http-fundamentals/16-idempotency/) |
| 02 | [Service authentication](../../02-authentication-authorization/10-service-authentication/) |
| 04 | [CAP and consistency](../../04-databases/07-cap-and-consistency/) |
| 05 | [Redis](../../05-caching/03-redis/), [Stampedes and hot keys](../../05-caching/05-stampedes-and-hot-keys/) |
| 06 | [Monolith vs microservices](../../06-backend-architecture/03-monolith-vs-microservices/), [Service communication](../../06-backend-architecture/04-service-communication/), [Kafka](../../06-backend-architecture/06-kafka/), [Event-driven architecture](../../06-backend-architecture/07-event-driven-architecture/), [Outbox and idempotent consumers](../../06-backend-architecture/08-outbox-and-idempotent-consumers/), [Sagas](../../06-backend-architecture/09-sagas/) |
| 07 | [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/), [Circuit breakers](../../07-performance-scalability/10-circuit-breakers/), [Load shedding](../../07-performance-scalability/11-load-shedding/) |
| 09 | [Retries and dead letters](../../09-background-processing/04-retries-and-dead-letters/) |
| 11 | [Kubernetes basics](../../11-devops/04-kubernetes-basics/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/), [Resources and autoscaling](../../11-devops/06-resources-and-autoscaling/), [Infrastructure as code](../../11-devops/10-infrastructure-as-code/) |
| 12 | [Distributed tracing](../../12-monitoring/07-distributed-tracing/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/) |
| 13 | [Testing strategy](../../13-testing/01-testing-strategy/), [Test doubles](../../13-testing/03-test-doubles/), [Contract tests](../../13-testing/06-contract-tests/), [End-to-end tests](../../13-testing/07-end-to-end-tests/) |
| 14 | [Blast radius](../../14-production-engineering/04-blast-radius/), [Chaos engineering](../../14-production-engineering/07-chaos-engineering/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- One of the Express projects. [ParcelTrack](../04-parceltrack-express/) is the best preparation, because of Redis and Lua
- [LearnLoop](../09-learnloop-nestjs/) or [HireHub](../07-hirehub-nestjs/) helps with the outbox
- If this is your first project with Kubernetes, read [AskDocs, M1](../11-askdocs-fastapi/milestones.md#m1--four-services-and-one-door) first. It explains the cluster in small steps
- 6 vCPU and 12 GB of memory for Docker, and 30 GB of disk
- Node 24, Docker, `kubectl`, `kind`, `helm`, `terraform`, `k6`

## 18. Set up

1. Create an empty repository outside this course, for example `flashcart/`.
2. Copy [openapi.yaml](openapi.yaml), [asyncapi.yaml](asyncapi.yaml) and [payment-provider.yaml](payment-provider.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--five-services-and-one-door).

Use these variable names, because the acceptance tests rely on them:

| Variable | Used by | Meaning | Production | For the acceptance tests |
|---|---|---|---|---|
| `AUTH_JWKS` | gateway | Public keys of the identity service, as JSON | required | see [acceptance](acceptance/README.md#keys-for-the-tests) |
| `AUTH_ISSUER` | gateway | Must be the same text as `iss` | required | `https://id.flashcart.test` |
| `OPERATOR_KEY_SHA256` | gateway | SHA-256 of the key of the operators, in hex | required, secret | see [acceptance](acceptance/README.md#keys-for-the-tests) |
| `RATE_LIMIT_PER_SECOND` | gateway | For each customer | `20` | `50` |
| `RATE_LIMIT_ANONYMOUS_PER_SECOND` | gateway | For each address without a token | `50` | `5000` |
| `MAX_ORDERS_IN_FLIGHT` | gateway | Orders at the same moment in one copy. More are refused | your measurement | `100` |
| `ADMISSION_SECONDS` | gateway | How long an admitted customer may send orders | `120` | `10` |
| `RESERVATION_SECONDS` | orders | Then an unpaid order is cancelled | `600` | `8` |
| `STOCK_PARTS` | inventory | Into how many parts the fast counter is split | `4` | `4` |
| `RECONCILE_SECONDS` | inventory | How often the counter is compared with PostgreSQL | `60` | `2` |
| `PAYMENT_PROVIDER_URL` | payments | | required | `http://host.docker.internal:18112` |
| `PAYMENT_API_KEY` | payments | | required, secret | `fakepay-test-key` |
| `PAYMENT_TIMEOUT_MS` | payments | For one call, everything together | `3000` | `500` |
| `RETRY_DELAYS_MS` | payments | Waiting times between attempts. The last one repeats | `1000,5000,15000,30000` | `200,400,800` |
| `BREAKER_OPEN_MS` | payments | Then one call may try again | `10000` | `2000` |
| `INTERNAL_SIGNING_KEY`, `INTERNAL_JWKS` | all | Tokens between services | required, secret | Secret |
| `DATABASE_URL` | all but gateway | A user and a database for each service | required, secret | Secret |
| `REDIS_URL` | gateway, inventory | | required | in the cluster |
| `KAFKA_BROKERS` | all but gateway | | required | in the cluster |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | all | The collector | required | in the cluster |
| `TRACE_KEEP_PERCENT` | collector | Normal traces that are kept | `10` | `100` |
| `CORS_ORIGINS` | gateway | Origins of the web app | required | `http://localhost:5173` |
| `APP_ENV` | all | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
make up          # cluster, systems, services, topics
make test        # your own tests, with the contract tests
make seed
make sale        # k6: 100,000 people, 5,000 pieces
make down
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 RECEIVER_HOST=host.docker.internal \
  npx tsx --test --test-concurrency=1 "16-capstone/12-flashcart-express/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables, and for running one milestone at a time.

## 20. When you are done

- You can delete the data of Redis during a sale, and show that nobody got piece number 5,001.
- You can point at any line between two systems and say what happens if the process dies there.
- You can say what a customer hears when the bank is down, and how fast.
- You can draw the graph "requests per second against p99", and point at the place where it breaks, and say why there.
- You know why you would not build five services next time. Or why you would.

---

← [AskDocs](../11-askdocs-fastapi/) · [Build it: milestones](milestones.md) →
