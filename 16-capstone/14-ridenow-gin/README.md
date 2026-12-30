# Project 14 — RideNow

> 5,000 cars tell you every second where they are. By the time you have saved it, it is wrong. Now find the right one, and give it to exactly one person.

**Stack:** Go, Gin, gRPC, Redis, PostgreSQL, Kafka API, Kubernetes, OpenTelemetry · **Level:** Advanced · **Milestones:** 10

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract |
| [asyncapi.yaml](asyncapi.yaml) | The messages of the WebSocket and of Kafka |
| [locations.proto](proto/ridenow/v1/locations.proto), [pricing.proto](proto/ridenow/v1/pricing.proto) | The calls between services |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished cluster |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

RideNow brings riders and drivers together. Phones of drivers send their position every second. Riders ask for a car, the closest driver gets an offer, and both see on their phones what happens.

The project has two kinds of data that could not be more different. **Positions** are many, cheap, and wrong after some seconds. If you lose one, the next one is on its way. **Rides** are few and expensive. If you lose one, somebody stands in the rain. You will store them in different systems, with different promises, and you will prove both promises while a part of the system is cut off.

This is the last project of the course. It uses almost everything from before, so the milestones say less about how to do it.

## 2. A day with RideNow

- It is Friday, 23:00, and it begins to rain. In five minutes, there are four times as many riders.
- A driver goes into a tunnel. The phone is silent for 20 seconds.
- Two riders at the same corner. One free car.
- The driver taps on "accept" in the same second in which the rider taps on "cancel".
- A phone with a bad connection receives messages more slowly than they are written.
- You deploy a new version. 5,000 phones lose their connection, and want it back at once.
- The machine with a quarter of the city does not answer. It is not dead. It is only cut off.
- One Redis is not enough any more. You add a fifth one, while people are driving.
- The receipt service was away for ten minutes. Nobody has noticed.

## 3. Who uses it

| User | Can |
|------|-----|
| Rider | See cars around, get a price, ask for a car, follow it, get a receipt |
| Driver | Send positions, answer offers, drive |
| Operator | See shards, find a driver, try out a ring, check the laws |

## 4. Real-world analogy

**The taxi radio of a small town, and what happened when the town grew.**

At first, one person at the radio knew where everybody was. "Car 7, where are you?" The answer was good for a minute, and nobody wrote it down (**positions with a short life**).

The town grew, and one person was not enough. So there were four, and each one got some quarters of the city on a map (**shards**). When a fifth one came, nobody drew a new map. Everybody gave away a few quarters (**consistent hashing**). Whoever stands at the border of two quarters must be asked about by two people.

One thing was never on the map: who has which passenger. For this, there was one book on one table, and only one pen (**a transaction in PostgreSQL**). When the radio was broken, some cars were invisible for a while. But no passenger ever had two taxis in front of the door.

## 5. Scope

- Prices with a formula, and a surcharge when there are more riders than cars
- Positions over WebSockets, with tickets, heartbeats and closing codes
- Locations on four Redis shards, with a hash ring that you write yourself
- Search over the borders of cells and shards
- Offers to one driver after the other
- Rides from the request to the receipt, with events in Kafka
- gRPC between the services, with deadlines
- Autoscaling up and down, chaos experiments, a game day

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Maps, roads, real routes | Straight lines × 1.3 are enough to learn about systems |
| Accounts and sign-in | An identity service gives out the tokens. The tests play it |
| Payments | [PayWave](../13-paywave-nestjs/) and [FlashCart](../12-flashcart-express/) do this properly |
| Several stops, shared rides, reservations | They make matching a different problem |
| The best match for all riders together | A good extension: collect for two seconds, then solve it for everybody |
| Several regions of the world | [M6](milestones.md#m6--the-radio-is-broken) asks what would change |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | A ride has at most one driver, and a driver has at most one ride and one open offer |
| F2 | Drivers get offers in the order of distance, one after the other, and never twice for one ride |
| F3 | A position is visible for riders after at most 3 seconds, and gone after `LOCATION_TTL_SECONDS` without a new one |
| F4 | A search near a border finds everybody, and nobody twice |
| F5 | If a part of the positions cannot be read, the answer says so |
| F6 | Riders see cars, and never who drives them. After the ride, nobody can follow anybody |
| F7 | The price of the quote is the price of the ride |
| F8 | Both people hear about every change, on whatever pod their phones are |
| F9 | A completed ride has exactly one receipt |
| F10 | A ride goes on without Kafka, without pricing, and without a shard |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), with [section 11](../BASELINE.md#11-advanced-projects-only), and:

- Every call between services has a deadline of 150 ms, and passes on the one of its caller if it is shorter.
- When a client goes away, all work for it stops, down to the last query.
- No service has state in memory that it cannot lose, except open connections.
- A pod of the edge holds 2,500 connections with less than 256 MB.
- `go test -race ./...` is clean.

### The promise

| | |
|---|---|
| **SLI** | Part of the rides with a free driver within 2 km at the moment of the request, that lead to a first offer within 2 seconds. A search that cannot read the map counts as bad |
| **SLO** | 99.5% in 28 days. The budget is 3 hours and 21 minutes |
| **Second promise** | 99% of positions are on the map within 1 second |
| **Laws, not promises** | The numbers in `GET /operations/invariants` are 0 |

### Two promises for two kinds of data

| Data | When a part is cut off, we choose | So | Measured by |
|------|-----------------------------------|----|-------------|
| Positions | **Availability** | An answer without this part, with `complete: false`. At most 3 s old | [consistency.test.ts](acceptance/consistency.test.ts) |
| Who drives whom | **Consistency** | Without PostgreSQL, there is no new ride. Rather an error than two cars | the same |
| Receipts | **Later is fine** | They wait in Kafka, or in the outbox | [trip-journey.test.ts](acceptance/trip-journey.test.ts) |

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets), but with **6 vCPU and 12 GB** for Docker.

| Requirement | Target | Measurement |
|---|---|---|
| Drivers online, one position per second each | 5,000 | k6 with WebSockets, 10 min |
| From phone to map | p99 under 1 s | Metrics |
| `GET /drivers/nearby`, 500 req/s | p95 under 100 ms | k6, at the same time |
| From request to first offer, 20 rides/s | p95 under 1 s, p99 under 2 s | Metrics |
| A fifth shard | At most 25% of the cells move, and no driver is missing | `sharding.test.ts` |
| Autoscaling under load | `locations` from 2 to 6 pods and back within 10 min, no OOM kill, CPU throttling under 25% | `docs/perf/` |
| After all positions were lost | Everybody is back within 5 s | `consistency.test.ts` |
| Restore of PostgreSQL | **RPO 5 min, RTO 30 min** | The drill in [M10](milestones.md#m10--friday-2300) |
| Seed data | 1,000,000 rides, 20,000 drivers | Count query |

## 10. Architecture

```mermaid
flowchart LR
  d([Drivers]) <-->|WebSocket| gw[Envoy Gateway]
  r([Riders]) <-->|REST, WebSocket| gw
  subgraph cluster [kind cluster]
    gw --> edge[edge<br/>Gin, tokens, connections]
    edge -->|gRPC stream of positions| loc[locations<br/>hash ring]
    edge -->|gRPC| dis[dispatch<br/>offers and rides]
    edge -->|gRPC| pri[pricing]
    dis -->|gRPC| loc
    pri -->|gRPC| loc
    loc --> r0[(loc-0)] & r1[(loc-1)] & r2[(loc-2)] & r3[(loc-3)]
    dis --> pg[(PostgreSQL)]
    dis -->|outbox| k[[ridenow.trips]]
    k --> bil[billing]
    k --> edge
    bil --> pg2[(PostgreSQL<br/>receipts)]
    edge -.->|offers to one phone| ps[(Redis Pub/Sub)]
    dis -.-> ps
  end
```

| Service | Does | Has state? |
|---------|------|------------|
| `edge` | The only one that speaks REST and WebSocket. Tokens, limits, tickets, pushing to phones | Open connections |
| `locations` | Knows on which shard a cell is. Writes, searches, merges | None. It is in four Redis |
| `dispatch` | Quotes, rides, offers. Decides who gets a ride | PostgreSQL |
| `pricing` | Calculates | None |
| `billing` | Reads events, writes receipts | PostgreSQL, a database of its own |

### The way to a car

1. The world is divided into **cells**, with [H3](https://h3geo.org/) or geohash.
2. The **ring** says which shard a cell belongs to.
3. In the shard, there is one **geo index for each cell**.
4. A search takes all cells that touch the circle, asks their shards *at the same time*, and merges the answers.

## 11. Data model

```mermaid
erDiagram
  DRIVERS ||--o{ OFFERS : gets
  QUOTES ||--o| RIDES : becomes
  RIDES ||--o{ OFFERS : "is offered as"
  RIDES ||--o{ OUTBOX : writes
  RIDES ||--o| RECEIPTS : "is billed by"
```

| Where | What | Important fields | What the database must guarantee |
|-------|------|------------------|----------------------------------|
| dispatch | `drivers` | `id`, `display_name`, `plate`, `model`, `class` | |
| | `quotes` | `rider_id`, `price_minor`, `surge_tenths`, `expires_at`, `used_at` | |
| | `rides` | `rider_id`, `driver_id`, `status`, `version`, `search_until` | One active ride for each rider, and one for each driver |
| | `offers` | `ride_id`, `driver_id`, `status`, `expires_at` | One open offer for each driver and for each ride. One offer for each pair |
| | `outbox` | `id`, `ride_id`, `payload`, `sent_at` | |
| billing | `receipts` | `ride_id`, `type`, `amount_minor` | One for each ride |
| | `processed_events`, `dead_letters` | | |
| Redis shards | `geo:{cell}`, `seen:{cell}`, `driver:{id}` | Position, time, class, free or not | Nothing. Everything here may disappear |
| Redis for the edge | Tickets, channels for each person | | A ticket works once |

## 12. Important sequences

### From the request to the ride

```mermaid
sequenceDiagram
  participant R as Rider
  participant E as edge
  participant D as dispatch
  participant L as locations
  participant A as Ann's phone
  R->>E: POST /rides
  E->>D: CreateRide, deadline 150 ms
  D->>D: insert ride + event in one transaction
  D-->>R: 201 searching
  D->>L: SearchNearby
  L->>L: 7 cells, 3 shards, at the same time
  L-->>D: Ann 300 m, Bob 900 m
  D->>D: insert offer for Ann, 15 s
  D-->>A: offer (over the pod that has her connection)
  A->>E: POST /offers/7/acceptance
  E->>D: AcceptOffer
  D->>D: one transaction: offer open and in time? ride still searching?
  D-->>A: 200, the ride
  D-->>R: ride matched, over Kafka and the edge
```

### A driver crosses a border

```mermaid
sequenceDiagram
  participant P as Phone
  participant L as locations
  participant A as Shard loc-1 (old cell)
  participant B as Shard loc-3 (new cell)
  P->>L: position in the new cell
  L->>B: add to the new cell
  L->>A: remove from the old cell
  Note over L,A: this can fail, and then there are two
  Note over L: a search takes the newer one of two
```

### When a pod of the edge stops

```mermaid
sequenceDiagram
  participant K as Kubernetes
  participant E as edge pod
  participant P as 2,500 phones
  K->>E: SIGTERM
  E->>E: /readyz = 503, no new connections
  loop over 10 seconds
    E->>P: close 1001, some at a time
    P->>P: wait 0 to 2 s
    P->>K: new ticket, new connection, another pod
  end
  E->>E: send last positions, stop
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `PUT /me/driver`, `GET /me/driver` | driver | Name and car |
| `POST /stream/tickets`, `GET /stream` | both | The WebSocket |
| `GET /drivers/nearby` | rider | Cars around a place |
| `POST /quotes`, `POST /rides` | rider | Price and request |
| `GET /offers/{offer_id}`, `POST /offers/{offer_id}/acceptance`, `POST /offers/{offer_id}/refusal` | driver | Yes or no |
| `POST /rides/{ride_id}/arrival`, `POST /rides/{ride_id}/start`, `POST /rides/{ride_id}/completion` | driver | The steps |
| `GET /rides`, `GET /rides/{ride_id}`, `POST /rides/{ride_id}/cancellation` | both | The ride |
| `GET /rides/{ride_id}/receipt` | rider | The receipt |
| `GET /operations/shards`, `POST /operations/ring/simulation`, `GET /operations/drivers/{driver_id}` | operator | The ring |
| `GET /operations/invariants`, `GET /operations/dead-letters` | operator | The laws |
| `GET /healthz`, `GET /readyz`, `GET /version` | nobody | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| Where does this driver live? | Riders see positions rounded to about 100 m, without IDs. Exact positions are never saved for longer than `LOCATION_TTL_SECONDS` |
| Following somebody after the ride | Pushing a position ends in the moment in which the ride ends |
| Tokens in URLs, and in logs of proxies | Tickets: one use, 30 seconds |
| A connection that lives longer than its token | It is closed with `4401` when the token ends |
| A driver reports for somebody else | The ID comes from the connection, and never from a message |
| A stolen or invented token | ES256 only, `iss`, `aud`, `exp`, `role`, and a life of at most 5 minutes |
| A phone sends 1,000 messages per second | Only the newest position is kept. Limits for size and for connections |
| Somebody reads slowly on purpose | A small buffer for each connection, then `1013` |
| A pod is taken over | Network policies: only `locations` reaches the shards, and only `dispatch` reaches its database |

Names, plates and positions do not belong in events, traces and logs.

## 15. Infrastructure

A kind cluster with five services of your own, and with PostgreSQL, one Redis for the edge and four for the locations, Redpanda, Envoy Gateway, the OpenTelemetry Collector, Tempo, Loki, Prometheus, Grafana, metrics-server and Chaos Mesh. Versions are in the [baseline](../BASELINE.md#1-versions). In addition, checked on 2026-12-30:

| Module | Version | For |
|------|---------|-----|
| `github.com/golang-jwt/jwt/v5` | v5.4.0 | Tokens |
| `github.com/uber/h3-go/v4` | v4.6.0 | Cells. Needs cgo. `github.com/mmcloughlin/geohash` v0.10.0 does not |
| `google.golang.org/protobuf` | v1.36.12 | Generated code |
| `buf` | v1.76.0 | Lint, generate, and find breaking changes in `.proto` files |
| `otelgin`, `otelgrpc` | v0.73.0 | Traces for Gin and gRPC |
| `github.com/twmb/franz-go/plugin/kotel` | v1.8.0 | Traces for Kafka |

| Address on your machine | System |
|---|---|
| `http://localhost:8080` | The gateway |
| `http://localhost:18082` | HTTP proxy of Redpanda, for `trip-journey.test.ts` |
| `http://localhost:9090`, `:3000`, `:3100`, `:3200` | Prometheus, Grafana, Loki, Tempo |

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 02 | [JSON Web Tokens](../../02-authentication-authorization/04-jwt/) |
| 03 | [gRPC](../../03-api-development/07-grpc/), [WebSockets](../../03-api-development/08-websockets/) |
| 04 | [SQL vs NoSQL](../../04-databases/02-sql-vs-nosql/), [CAP and consistency](../../04-databases/07-cap-and-consistency/), [Replication and sharding](../../04-databases/10-replication-and-sharding/) |
| 05 | [Redis](../../05-caching/03-redis/) |
| 06 | [Service communication](../../06-backend-architecture/04-service-communication/), [Kafka](../../06-backend-architecture/06-kafka/), [Event-driven architecture](../../06-backend-architecture/07-event-driven-architecture/) |
| 07 | [Scaling](../../07-performance-scalability/05-scaling/), [Load balancing](../../07-performance-scalability/06-load-balancing/), [Consistent hashing](../../07-performance-scalability/07-consistent-hashing/) |
| 08 | [Broken access control](../../08-security/08-broken-access-control/) |
| 11 | [Kubernetes basics](../../11-devops/04-kubernetes-basics/), [Resources and autoscaling](../../11-devops/06-resources-and-autoscaling/), [Kubernetes networking](../../11-devops/07-kubernetes-networking/), [Infrastructure as code](../../11-devops/10-infrastructure-as-code/) |
| 12 | [Log aggregation](../../12-monitoring/03-log-aggregation/), [OpenTelemetry](../../12-monitoring/08-opentelemetry/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/) |
| 13 | [End-to-end tests](../../13-testing/07-end-to-end-tests/) |
| 14 | [Chaos engineering](../../14-production-engineering/07-chaos-engineering/), [Incident response](../../14-production-engineering/08-incident-response/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- [ParkPulse](../10-parkpulse-gin/), or some experience with Go: goroutines, channels, contexts
- One project with Kubernetes. If this is the first one, read [AskDocs, M1](../11-askdocs-fastapi/milestones.md#m1--four-services-and-one-door)
- Good to have: [FlashCart, M5](../12-flashcart-express/milestones.md#m5--messages-that-arrive) for the outbox
- 6 vCPU and 12 GB of memory for Docker, and 40 GB of disk
- Go 1.27, Docker, `kubectl`, `kind`, `helm`, `terraform`, `k6`, `buf`

## 18. Set up

1. Create an empty repository outside this course, for example `ridenow/`.
2. Copy [openapi.yaml](openapi.yaml), [asyncapi.yaml](asyncapi.yaml) and the folder `proto/` into it.
3. Follow [milestone M1](milestones.md#m1--five-services-that-talk).

Use these variable names, because the acceptance tests rely on them:

| Variable | Used by | Meaning | Production | For the acceptance tests |
|---|---|---|---|---|
| `AUTH_ISSUER`, `AUTH_JWKS` | edge | Who gives out tokens, and the public keys | required | see [acceptance](acceptance/README.md#keys-for-the-tests) |
| `OPERATOR_KEY_SHA256` | edge | SHA-256 of the operator key, in hex | required, secret | the same place |
| `RATE_LIMIT_PER_SECOND`, `RATE_LIMIT_BURST` | edge | For each person | `10`, `30` | `50`, `100` |
| `TICKET_SECONDS` | edge | Life of a ticket | `30` | `30` |
| `HEARTBEAT_SECONDS` | edge | Between two pings | `20` | `1` |
| `DRAIN_SECONDS` | edge | Time to send all phones away before stopping | `10` | `4` |
| `LOCATIONS_ADDR`, `DISPATCH_ADDR`, `PRICING_ADDR` | edge, dispatch, pricing | For gRPC, for example `dns:///locations-headless:9090` | required | in the cluster |
| `RPC_TIMEOUT_MS` | all | Longest time for one call | `150` | `150` |
| `LOCATION_SHARDS` | locations | `loc-0=redis-loc-0:6379,loc-1=…` | required | four shards |
| `RING_VIRTUAL_NODES` | locations | Points on the ring for each shard | `500` | `500` |
| `LOCATION_TTL_SECONDS` | locations | Then a driver is gone from the map | `15` | `5` |
| `MATCH_RADIUS_M` | dispatch | Farther away, nobody is asked | `5000` | `5000` |
| `QUOTE_SECONDS` | dispatch | How long a price is fixed | `120` | `8` |
| `OFFER_SECONDS` | dispatch | Time to say yes | `15` | `3` |
| `SEARCH_SECONDS` | dispatch | Then nobody was found | `180` | `12` |
| `DATABASE_URL` | dispatch, billing | Each one has its own database and user | required, secret | in the cluster |
| `REDIS_URL` | edge, dispatch | Tickets, and messages to one phone | required, secret | in the cluster |
| `KAFKA_BROKERS` | dispatch, billing, edge | | required | in the cluster |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | all | The collector | required | in the cluster |
| `TRACE_KEEP_PERCENT` | collector | Normal traces that are kept | `10` | `100` |
| `CORS_ORIGINS` | edge | Origins of the web app | required | `http://localhost:5173` |
| `APP_ENV` | all | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
make up          # cluster, systems, services
make test        # go test -race ./...
make seed
make friday      # k6: 5,000 drivers, and the rain begins
make down
```

Then, from the root of this course repository:

```bash
npx tsx --test --test-concurrency=1 "16-capstone/14-ridenow-gin/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables, and for running one milestone at a time.

## 20. When you are done

- You can say for every piece of data what you give up when the network is cut, and show it.
- You can add a shard on a Friday evening, and prove that nobody was lost.
- You know what 5,000 open connections cost, and what happens when all of them come back at once.
- You found out what your autoscaler does too late, and why.
- You have led an incident, and written down what the *system* did wrong, and not the person.

And you have finished the course. Look at your first project from [module 16](../README.md) again. What would you do differently now?

---

← [PayWave](../13-paywave-nestjs/) · [Build it: milestones](milestones.md) →
