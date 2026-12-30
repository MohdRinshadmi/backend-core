# RideNow — Build It Step by Step

> Ten milestones from five empty services to a Friday evening with 5,000 cars. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--five-services-that-talk) | Five services that talk | ●●●○ | 5 days |
| [M2](#m2--where-are-you) | Where are you? | ●●●● | 5 days |
| [M3](#m3--four-people-at-the-radio) | Four people at the radio | ●●●● | 5 days |
| [M4](#m4--the-closest-car) | The closest car | ●●●● | 5 days |
| [M5](#m5--from-door-to-door) | From door to door | ●●●○ | 4 days |
| [M6](#m6--the-radio-is-broken) | The radio is broken | ●●●● | 3 days |
| [M7](#m7--it-begins-to-rain) | It begins to rain | ●●●○ | 3–4 days |
| [M8](#m8--one-ride-one-story) | One ride, one story | ●●○○ | 2–3 days |
| [M9](#m9--break-it-on-purpose) | Break it on purpose | ●●●○ | 3 days |
| [M10](#m10--friday-2300) | Friday, 23:00 | ●●●○ | 3 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
npx tsx --test 16-capstone/14-ridenow-gin/acceptance/<file>
```

### A folder layout that works

```text
ridenow/
├── cmd/{edge,dispatch,locations,pricing,billing}/main.go    # small: read config, build parts, wait
├── internal/
│   ├── edge/          # Gin, WebSocket hub, tickets
│   ├── dispatch/      # rides, offers, search loop, outbox
│   ├── locations/     # ring/, cells, shards
│   ├── pricing/       # one pure function, and a client
│   ├── billing/       # consumer, receipts
│   └── platform/      # config, logging, tracing, gRPC client and server, problem details
├── proto/ridenow/v1/  gen/                 # .proto files, and generated code
├── migrations/{dispatch,billing}/  queries/
├── deploy/chart/  deploy/systems/  deploy/chaos/
├── infra/             # Terraform: cluster, topics
├── load/              # k6
├── docs/adr/  docs/dr/  docs/perf/  docs/runbooks/  docs/incidents/
├── Dockerfile  Makefile  go.mod  go.sum  buf.yaml  sqlc.yaml  openapi.yaml  asyncapi.yaml
```

**Rule of thumb:** a service imports `platform` and its own folder. If `billing` imports `dispatch`, you have one service with two names.

---

## M1 — Five services that talk

**Objective:** a request goes in as REST, and travels through gRPC with a deadline.

**Topics:** [gRPC](../../03-api-development/07-grpc/), [Service communication](../../06-backend-architecture/04-service-communication/), [Kubernetes basics](../../11-devops/04-kubernetes-basics/), [Kubernetes networking](../../11-devops/07-kubernetes-networking/)

### Steps

1. **Write `platform`** as in [ParkPulse, M1](../10-parkpulse-gin/milestones.md#m1--a-foundation-in-go): config with all errors at once, `slog`, problem details, middleware for Gin in the right order, starting and stopping.
2. **Generate code** from the `.proto` files with `buf`. In the CI: `buf lint`, `buf breaking`, and "generated code is up to date".
3. **Write `pricing`** first. It is a pure function with a table of tests, and a gRPC server around it. The surcharge is always 1.0 for now.
4. **Give every call a deadline.** An interceptor of the server refuses calls without one. An interceptor of the client sets `RPC_TIMEOUT_MS`, but never more than what is left.
5. **Pass on** request ID, trace and person as metadata. The services behind trust the edge, and nobody else can reach them.
6. **Turn gRPC codes into problem details** at one place: `NOT_FOUND`, `FAILED_PRECONDITION`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`, … What is `500`, and what is `503`?
7. **Check tokens** in the edge: only `ES256`, all claims, at most 5 minutes of life, and the role. A route says which role it needs.
8. **Bring it into kind** with a Helm chart and `make up`, two pods for each service, with requests, limits and probes. gRPC services have the health service of gRPC.
9. **Look at how calls are shared:** with a normal Service, all calls of one pod go to one pod. Prove it with a log line. Then use a headless Service, and `round_robin` in the client.
10. **Close the doors** with network policies.

**Expected behaviour:** `POST /quotes` gives a price. You stop `pricing`, and the answer is `503 pricing_unavailable`, in less than a second.

**Done when**

- [ ] 100 quotes reach both pods of `pricing`, about half each
- [ ] A test proves that a request with 80 ms left passes on at most 80 ms
- [ ] ADR written: gRPC inside and REST outside. What would be simpler with only one?
- [ ] `foundation.test.ts` passes

---

## M2 — Where are you?

**Objective:** thousands of phones hold a connection, and a bad one harms nobody else.

**Topics:** [WebSockets](../../03-api-development/08-websockets/), [Load balancing](../../07-performance-scalability/06-load-balancing/), [JSON Web Tokens](../../02-authentication-authorization/04-jwt/), [Broken access control](../../08-security/08-broken-access-control/)

### Steps

1. **Give out tickets:** random, in Redis, with an end. Take and delete in one step.
2. **Open the connection** with `coder/websocket`. Two goroutines for each one: reading and writing. Who tells the other one to stop? Draw it.
3. **Write a hub:** which person is connected here? A driver has one connection in the whole cluster, so the newest pod must tell the old one.
4. **Give each connection a small queue** for writing. If it is full, close with `1013`. Never wait for a slow phone while you hold a lock.
5. **Handle positions:** check, compare the time with the last one, and put it into a map "newest position for each driver". The next one overwrites it. This is why 300 messages may give 2 acks.
6. **Send the map** every 200 ms in one group to `locations`, over a gRPC stream. Only when it is saved, send the ack.
7. **Write `locations`** with one single Redis for now. A position with a time to live.
8. **Send pings.** Close who does not answer two of them. Close with `4401` when the token ends.
9. **Stop politely:** not ready, no new connections, then close all others with `1001`, spread over `DRAIN_SECONDS`.
10. **Measure:** 2,500 connections in one pod. How much memory does one connection cost? How many goroutines are there after all of them have gone?

**Expected behaviour:** a phone moves, and one second later `GET /operations/drivers/{driver_id}` knows it. You pull out the plug, and the car is gone after `LOCATION_TTL_SECONDS`.

**Done when**

- [ ] The number of goroutines is the same before and after 1,000 connections
- [ ] A test with a phone that never reads: the others notice nothing, and memory stays flat
- [ ] ADR written: tickets, and not tokens in the URL
- [ ] `locations.test.ts` passes. Three of its tests need `GET /drivers/nearby`. Build a simple one now, and the right one in M4

---

## M3 — Four people at the radio

**Objective:** positions live on four shards, and a fifth one can come at any time.

**Topics:** [Consistent hashing](../../07-performance-scalability/07-consistent-hashing/), [Replication and sharding](../../04-databases/10-replication-and-sharding/), [SQL vs NoSQL](../../04-databases/02-sql-vs-nosql/)

### Steps

1. **Choose the cells.** H3 or geohash, and which size? Small ones share the load well, but a search needs many. Calculate for a radius of 5 km, and write it into an ADR.
2. **Write the ring** as a package without any network: `New(names, virtualNodes)`, `Shard(cell)`. Sorted points, and a binary search. Use a hash that is the same in every process and in every year.
3. **Test it with numbers:** how full is the fullest shard? How much moves with a fifth one? Try 1, 10, 100, 500 virtual nodes, and draw it.
4. **Build `POST /operations/ring/simulation`** with exactly this package.
5. **Write to the right shard.** One pipeline for each shard, all at the same time, each with a deadline. A shard that fails does not stop the others.
6. **Handle borders:** the driver goes from one cell to another one, maybe on another shard. Add first, then remove. If the second step fails, there is a ghost. Who removes it?
7. **Search over cells:** all that touch the circle, all shards at the same time, merge, sort, cut.
8. **Change the ring while people drive.** For some seconds, there are two rings. Where do you write? Where do you read? When is the old one forgotten? Positions have a short life, and this makes it much easier than with a normal database. Why?
9. **All pods must know the same ring.** Where does it come from, and what happens in the seconds in which two pods disagree?

**Expected behaviour:** you add `loc-4` while 60 cars are driving. No search misses one.

**Done when**

- [ ] A chart: virtual nodes against balance and movement
- [ ] ADR written: size of the cells. ADR written: Redis for positions and PostgreSQL for rides, with measured numbers of writes
- [ ] `sharding.test.ts` passes, once also with its commands

---

## M4 — The closest car

**Objective:** the closest driver gets the offer, and one ride has one driver.

**Topics:** [Redis](../../05-caching/03-redis/), [gRPC](../../03-api-development/07-grpc/), context cancellation in Go

### Steps

1. **Finish `SearchNearby`:** `GEOSEARCH` in each cell, only fresh ones, only free ones, the right class, without the excluded ones. Round what riders see.
2. **Pass on the context.** A rider closes the app during a search. All calls to all shards end. Prove it with a metric "searches that are running now".
3. **Write the tables** `quotes`, `rides`, `offers`. Put F1 into the database: unique indexes with a condition. Try to break them with SQL before you write Go.
4. **Write the acceptance** as one transaction: is the offer open and in time, and is the ride still searching? One row or none. Then try it with 20 goroutines.
5. **Write the search loop:** find, offer, wait, next. It must survive the death of the pod. So the state is in PostgreSQL, and any pod can continue. How does a pod find rides that nobody takes care of?
6. **Send the offer** to the pod that has the connection. If the phone is not there, the offer ends by itself.
7. **Tell `locations`** who is free. This is only a filter. What happens if this message is lost? In both directions?
8. **End the search** after `SEARCH_SECONDS`. Look again every second, because new drivers come online.
9. **Add the surcharge:** demand and supply around the pickup. It may be some seconds old. The price in the quote is fixed.
10. **Map the deadline:** if no shard has answered, `503` with `Retry-After`. If some have, `complete: false`.

**Expected behaviour:** 20 riders and 10 cars at one corner. 10 rides, 10 different drivers, and 10 people who hear "nobody found".

**Done when**

- [ ] The race detector finds nothing in the test with 20 goroutines
- [ ] You killed the pod of `dispatch` during a search, and the search went on
- [ ] ADR written: one offer after the other, or three at once
- [ ] `matching.test.ts` passes, once also with the slow commands. One test about cancelling needs M5

---

## M5 — From door to door

**Objective:** every step is saved once, told to everybody, and paid once.

**Topics:** [Kafka](../../06-backend-architecture/06-kafka/), [Event-driven architecture](../../06-backend-architecture/07-event-driven-architecture/), [End-to-end tests](../../13-testing/07-end-to-end-tests/)

### Steps

1. **Draw the states** of a ride, and write them as a table: state, event, next state. Everything that is not in the table is `409`.
2. **Write each step** as an update with a condition, `version + 1`, and the row for the outbox, in one transaction. A second tap gives the same answer.
3. **Send the outbox** to `ridenow.trips`, with the ride as the key. If you have not done this before, see [FlashCart, M5](../12-flashcart-express/milestones.md#m5--messages-that-arrive).
4. **Write `billing`:** read, check, save the receipt and the ID of the event in one transaction, then commit the offset. One receipt for each ride, also if two *different* events say "completed".
5. **Send broken messages** to the dead letters, and go on.
6. **Push to phones:** every pod of the edge reads *all* events, and sends those whose people are connected here. So no consumer group. From where does it begin to read after a start?
7. **Push the position** of the driver to the rider, at most once per second, and only during the ride.
8. **Let drivers give a ride back.** The search begins again, without them.
9. **Write one test of your own** for the complete way, in your CI, with all services. One is enough. Why not twenty?

**Expected behaviour:** you stop Redpanda and drive a complete ride. Everything works, except the receipt. You start it, and the receipt comes.

**Done when**

- [ ] The table of states is in `docs/`, and a test tries every state with every step
- [ ] A new consumer that counts rides per city needs no change in `dispatch`
- [ ] `trip-journey.test.ts` passes, once also with its commands

---

## M6 — The radio is broken

**Objective:** you decide what is given up when the network is cut, before the network decides it for you.

**Topics:** [CAP and consistency](../../04-databases/07-cap-and-consistency/)

### Steps

1. **Make a table** of all data: position, free or not, ride, offer, quote, ticket, receipt, ring. For each one: when it is cut off, do we answer with something old, with a part, or not at all? What does the user see?
2. **Cut off one shard** with Chaos Mesh. Not kill it: cut it off. The connections stay open, and nobody answers. What does your client do for the first 150 ms? And the thousandth time?
3. **Remember that a shard is away.** Do not ask it for some seconds, then try with one call.
4. **Say `complete: false`** honestly. What does `dispatch` do with a half answer? And `pricing`?
5. **Cut `dispatch` off from PostgreSQL.** No new rides, no yes to an offer. A clear `503`, and no half ride.
6. **Think through this case:** the driver says yes, PostgreSQL commits, and the answer is lost. The phone asks again. What must be true?
7. **Empty all shards at once.** After one second, everybody reports again. But are drivers with a passenger free now?
8. **Write the ADR:** your table, with a measured number in each line. And one paragraph about two regions of the world: what would have to change?

**Expected behaviour:** a quarter of the map is empty and says so. In the rest, nobody notices anything. No ride has two drivers.

**Done when**

- [ ] Each line in the table has a test or an experiment
- [ ] After the cut, the first normal answer comes within 5 seconds
- [ ] `consistency.test.ts` passes with all of its commands

---

## M7 — It begins to rain

**Objective:** more pods when people need them, fewer when they are asleep, and nobody notices the change.

**Topics:** [Resources and autoscaling](../../11-devops/06-resources-and-autoscaling/), [Scaling](../../07-performance-scalability/05-scaling/)

### Steps

1. **Write `make friday`:** 5,000 drivers with k6, then four times as many riders within five minutes.
2. **Measure one pod first.** How many positions per second can one pod of `locations` handle with 1 CPU? Requests and limits come from this number.
3. **Set `GOMEMLIMIT`** for all services, and look at how Go sees the CPU limit. Look at throttling before and after.
4. **Add an HPA** for `locations`, from 2 to 6 pods, by CPU. Watch it: how many seconds from the rain to the first new pod that works? Write a timeline.
5. **Use another number for `edge`.** Connections cost memory, and almost no CPU. Which metric is right? What does Prometheus Adapter do?
6. **Look at new pods:** they are ready, and have nothing to do, because connections of WebSocket and gRPC live for hours. How do they get work?
7. **Scale down gently.** A pod of the edge with 2,000 phones leaves. How long may it take? How many pods may leave in one minute?
8. **Find what does not scale:** you have six pods of `locations`, and four Redis. Which one is full first now?

**Expected behaviour:** 2 → 6 → 2 pods within ten minutes, and p95 of the search under 100 ms for all of this time, except maybe for the first minute. Explain this minute.

**Done when**

- [ ] `docs/perf/` has the timeline, the output of `kubectl get hpa -w`, and the results of k6 with 1, 2, 4 and 6 pods
- [ ] No OOM kill, CPU throttling under 25%
- [ ] ADR written: which metric for which service, and why
- [ ] In your CI, `foundation.test.ts` passes with 1 and with 3 pods of each service. With 1 pod, the test about several copies must fail

---

## M8 — One ride, one story

**Objective:** you find out in two minutes why one person waited for 40 seconds.

**Topics:** [OpenTelemetry](../../12-monitoring/08-opentelemetry/), [Log aggregation](../../12-monitoring/03-log-aggregation/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/)

### Steps

1. **Trace** with `otelgin`, `otelgrpc` and `kotel`: `ridenow-edge`, `ridenow-dispatch`, `ridenow-locations`, `ridenow-pricing`, `ridenow-billing`. The outbox saves the `traceparent`. Export to the collector.
2. **Decide what is *not* traced:** 5,000 positions per second. Metrics are enough for them.
3. **Let the collector choose** what is kept: errors, slow ones, and `TRACE_KEEP_PERCENT` of the rest.
4. **Send logs to Loki** with few labels: service, level. One question must find all lines of one trace. Save this question in your runbook.
5. **Write the SLI** from the [promise](README.md#the-promise). The hard part is "with a free driver within 2 km". Who knows this, and when?
6. **Write the rules** `slo:searches_bad:ratio_rate5m`, `…30m`, `…1h`, `…6h`, and the alerts `SearchBudgetFastBurn` and `SearchBudgetSlowBurn`. Details are in [AskDocs, M8](../11-askdocs-fastapi/milestones.md#m8--a-promise-and-an-alarm).
7. **Add an alert for the laws:** each number in `GET /operations/invariants` that is not 0.
8. **Build a dashboard** for a Friday: drivers online, free drivers, searches, time to the offer, connections for each pod, load of each shard.

**Expected behaviour:** you make the shards slow. The alarm comes within three minutes, and the dashboard shows where.

**Done when**

- [ ] From an alert to the trace of one bad ride in less than two minutes, with a clock
- [ ] `promtool test rules` passes, also for a night with three rides
- [ ] Runbooks for all alerts
- [ ] `slo.test.ts` passes, once also with the slow commands

---

## M9 — Break it on purpose

**Objective:** you know what happens when something dies, because you have seen it.

**Topics:** [Chaos engineering](../../14-production-engineering/07-chaos-engineering/)

### Steps

1. **Write down the steady state** in numbers: offers within 2 s, rides per minute, laws at 0.
2. **Write four experiments** for Chaos Mesh, each with a hypothesis, what you touch, and when you stop at once:
   - a location shard dies under load
   - the network between `dispatch` and `locations` gets 100 ms slower
   - half of the pods of the edge die in the same second
   - PostgreSQL is away for 30 seconds
3. **Write what you expect** *before* you start. Being wrong is the result that you want.
4. **Run them** during `make friday`. Look only at the dashboard, and not at the cluster. Does it show what is going on?
5. **Look at the return:** 2,500 phones want a ticket at the same moment. What is full first? Try it with and without the random pause.
6. **Repair what you found.** Run it again.
7. **Let one experiment run every week** in your CI, with an automatic stop.

**Expected behaviour:** a dead shard is a hole on the map for some seconds. No ride is lost, and the SLO holds.

**Done when**

- [ ] Four reports: hypothesis, result, what surprised you, what you have changed
- [ ] At least one hypothesis was wrong
- [ ] `resilience.test.ts` passes with all of its commands

---

## M10 — Friday, 23:00

**Objective:** something breaks that you do not know, and you stay calm.

**Topics:** [Incident response](../../14-production-engineering/08-incident-response/), [Infrastructure as code](../../11-devops/10-infrastructure-as-code/), [Disaster recovery](../../14-production-engineering/06-disaster-recovery/)

### Steps

1. **Finish Terraform:** cluster, topics, and their settings. `terraform plan` shows no changes. The output is a part of each pull request.
2. **Write down** severity levels with examples, and the roles: who leads, who repairs, who talks to people outside.
3. **Practise a restore** of PostgreSQL to a point in time, as in [PayWave, M10](../13-paywave-nestjs/milestones.md#m10--the-worst-day), but shorter. What about riders who are sitting in a car right now, and whose ride is missing in the backup?
4. **Prepare the game day:** `make friday` runs. A friend gets three closed envelopes with faults, and opens one. You see only the alert.
5. **Work on the incident.** One leads, one repairs, one writes everything down with times. First make it better, then find out why.
6. **Tell your users** what is going on, twice, in two sentences each.
7. **Write the postmortem** within two days: timeline, impact in numbers, what helped, what did not, and actions with a name and a date. Nobody is guilty. "Ann typed the wrong command" is where the questions begin: why was this possible?
8. **Do one of the actions** at once.

**Expected behaviour:** in the first game day, you look for the right dashboard for ten minutes. In the second one, there is a link in the alert.

**Done when**

- [ ] `docs/incidents/` has the timeline and the postmortem
- [ ] `docs/dr/` has the restore, with measured RPO and RTO
- [ ] One action from the postmortem is merged
- [ ] All files in `acceptance/` pass on a fresh cluster, with all commands set

---

← [Project brief](README.md) · [Hints](hints.md) →
