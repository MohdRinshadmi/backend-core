# FlashCart — Build It Step by Step

> Ten milestones from an empty folder to a sale that you can break in the middle, and the books still agree. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--five-services-and-one-door) | Five services and one door | ●●●○ | 5 days |
| [M2](#m2--exactly-ten) | Exactly ten | ●●●● | 5 days |
| [M3](#m3--the-same-key-for-everybody) | The same key for everybody | ●●●○ | 3 days |
| [M4](#m4--goods-and-money) | Goods and money | ●●●● | 6 days |
| [M5](#m5--messages-that-arrive) | Messages that arrive | ●●●● | 4 days |
| [M6](#m6--a-bank-with-bad-days) | A bank with bad days | ●●●○ | 3 days |
| [M7](#m7--a-friendly-no) | A friendly no | ●●●● | 4 days |
| [M8](#m8--promises-between-services) | Promises between services | ●●○○ | 2 days |
| [M9](#m9--one-order-one-story) | One order, one story | ●●●○ | 3 days |
| [M10](#m10--the-sale) | The sale | ●●●● | 5 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 RECEIVER_HOST=host.docker.internal npx tsx --test 16-capstone/12-flashcart-express/acceptance/<file>
```

### A folder layout that works

```text
flashcart/
├── packages/
│   ├── platform/          # config, logging, tracing, http client, tokens, problem details
│   ├── messaging/         # outbox, relay, consumer, dead letters
│   └── contracts/         # zod schemas for asyncapi.yaml
├── services/
│   ├── gateway/  orders/  inventory/  payments/  shipping/
│   │   ├── src/{routes,domain,store}/
│   │   ├── migrations/
│   │   └── test/
├── pacts/                 # contracts between services
├── deploy/chart/  deploy/systems/  deploy/chaos/
├── infra/                 # Terraform: cluster, topics
├── load/                  # k6
├── tools/fakepay/         # the bank, for your own development
├── docs/adr/  docs/dr/  docs/perf/  docs/runbooks/  docs/incidents/  docs/threat-model.md
├── Dockerfile  Makefile  package.json  package-lock.json  openapi.yaml  asyncapi.yaml
```

**Rule of thumb:** a service may import `packages/`, and never another service. `packages/` knows nothing about shoes.

---

## M1 — Five services and one door

**Objective:** a cluster with one command. The gateway knows who somebody is, and the services behind it believe only the gateway.

**Topics:** [Monolith vs microservices](../../06-backend-architecture/03-monolith-vs-microservices/), [Service communication](../../06-backend-architecture/04-service-communication/), [Service authentication](../../02-authentication-authorization/10-service-authentication/), [Kubernetes basics](../../11-devops/04-kubernetes-basics/)

### Steps

1. **Write the ADR first:** "five services, or one?" Name three reasons for one. Then name what must be true before five are better. You build five to learn what they cost.
2. **Start a workspace** (npm workspaces) with `platform` and two services, `gateway` and `inventory`. One lockfile, strict TypeScript, one Dockerfile with the service as an argument. The set-up of an Express service is in [ParcelTrack, M1](../04-parceltrack-express/milestones.md).
3. **Put the common things into `platform`:** configuration with zod, problem details, request IDs, logs, graceful stop, and one HTTP client. Every call through this client has a time limit and passes on the request ID and `traceparent`.
4. **Check tokens in the gateway** with the public keys from `AUTH_JWKS`. `ES256` and nothing else. Try all wrong tokens of the [test](acceptance/foundation.test.ts).
5. **Make tokens for the inside.** The gateway signs a new, small token for each call: valid for 60 seconds, for one service, with the ID of the customer. Every service checks it. Now a header with a name in it is worth nothing.
6. **Build products and sales** in `inventory`, with the routes of the operator. Status is calculated from the time, and never saved.
7. **Forward** in the gateway: which path belongs to which service? A list of allowed paths, and everything else is `404`. Do not forward headers that you do not know.
8. **Limit requests** for each customer, with a script in Redis as in [ParcelTrack](../04-parceltrack-express/). What happens if Redis is away: open or closed? Write it down.
9. **Bring it into kind.** If this is new for you, [AskDocs, M1](../11-askdocs-fastapi/milestones.md#m1--four-services-and-one-door) goes through it step by step: cluster, chart, probes, gateway, network policies. Two copies of each service from the beginning.
10. **Add `orders`** with an empty list, and `payments` and `shipping` with nothing but health.

**Expected behaviour:** `make up`, and after some minutes, `curl localhost:8080/products` works. `kubectl exec` into `shipping`, and a call to `orders` without a token gives `401`.

**Done when**

- [ ] `make down && make up` works twice in a row
- [ ] Each service has its own database and a user that cannot see the others, and you tried it
- [ ] ADR for the split, and an ADR for tokens inside
- [ ] `foundation.test.ts` passes

---

## M2 — Exactly ten

**Objective:** 200 people want 10 pieces. Ten get one, 190 hear "sold out", and no crash changes this.

**Topics:** [Redis](../../05-caching/03-redis/), [CAP and consistency](../../04-databases/07-cap-and-consistency/), [Idempotency](../../01-http-fundamentals/16-idempotency/)

### Steps

**The simple way, and its limit**

1. **Do it with PostgreSQL alone:** one row for each sale, `UPDATE … SET available = available - $1 WHERE available >= $1`. This is right. Now measure with 200 connections. How many orders per second, and what does everybody wait for? Keep this number for your ADR.

**The fast counter**

2. **Write one Lua script** that decides everything at once: is the customer under their limit, is enough left, take it. Two commands from Node are not the same as one script. Why?
3. **Make it repeatable.** The script gets the ID of the order. The same order a second time gives the same answer, and takes nothing.
4. **Save the reservation in PostgreSQL** after the "yes" and before the answer. Now think about each line: what if the process dies between Redis and PostgreSQL? Who gives the piece back?
5. **Create a simple version of tickets.** For now, everybody is admitted at once. The real line comes in M7.

**The order**

6. **Build `POST /orders`** in `orders`. Save the intent first, then call `inventory`, then finish. If you call first and save later, a crash leaves a reservation that nobody knows.
7. **Handle `Idempotency-Key`** with a unique constraint. Twenty equal requests at once make one order. What does the loser of this race answer while the winner is still working? What if the answer is `409 sold_out`: is it saved?
8. **End reservations** at `expires_at`. The job must work with two copies, and the piece must not come back twice.

**When Redis forgets**

9. **Build the counter again** from PostgreSQL if its key is missing: quantity minus everything that is reserved or sold.
10. **Find the hole.** Redis said yes to Sam, and Sam's row is not in PostgreSQL yet. Now Redis is wiped, and somebody builds the counter again, without Sam. Draw this on paper. Then use `stock_epoch`, and find out how it closes the hole.
11. **Compare both** every `RECONCILE_SECONDS`, and correct Redis. Never the other way round. Why must this job be careful while people are buying?

**Expected behaviour:** a loop of `FLUSHALL` every second, during a sale of 1,000 pieces, sells at most 1,000 pieces.

**Done when**

- [ ] ADR with your numbers: row lock, Redis, and why both
- [ ] A test of your own runs the reservation 1,000 times in random order with crashes between the steps, and `total` is always right
- [ ] You wrote down which kind of data is CP and which one is AP
- [ ] `reservations.test.ts` passes. The two tests with "M4" in their name come later

---

## M3 — The same key for everybody

**Objective:** 2,000 people press F5 every second, and Redis hardly notices.

**Topics:** [Stampedes and hot keys](../../05-caching/05-stampedes-and-hot-keys/)

### Steps

1. **Measure first.** `GET /sales/{sale_id}` with 2,000 requests per second. How many commands does Redis get for each request?
2. **Keep the answer in the memory** of each process for one second. When it is over, only *one* request asks again, and the others wait for it or take the old one.
3. **Remember "sold out"** in memory, too. 95% of all orders end here, and they need no trip to Redis. But a piece can come back. How long may this flag live?
4. **Split the counter** into `STOCK_PARTS` keys. Each customer belongs to one part. When their own part is empty, look into the others.
5. **Find the last piece.** 13 pieces in 4 parts, one customer after the other: all 13 must be sold. Then the harder one: three pieces are left, in three parts, and somebody wants all three.
6. **Think about where splitting helps.** With one Redis, all parts are on the same CPU. With three, each part can be on another one, but a script can no longer see all parts at once. Write an ADR: when would you do it, and what would change in step 5?
7. **Measure the stock module alone:** 20,000 questions per second from two processes, with your cache. Look at the CPU of Redis.

**Expected behaviour:** in the graph, requests go up from 100 to 2,000 per second, and the commands of Redis stay nearly flat.

**Done when**

- [ ] `docs/perf/` has the numbers before and after each of the three steps
- [ ] An ADR about splitting, with one Redis and with three
- [ ] `hot-key.test.ts` passes, once also with `REDIS_COMMANDS_CMD`

---

## M4 — Goods and money

**Objective:** an order is either paid and sent, or neither. Also when the bank lies.

**Topics:** [Sagas](../../06-backend-architecture/09-sagas/), [Event-driven architecture](../../06-backend-architecture/07-event-driven-architecture/), [Test doubles](../../13-testing/03-test-doubles/)

### Steps

1. **Write a small FakePay** from [payment-provider.yaml](payment-provider.yaml), with moods: slow, broken, takes the money and says nothing. You need it every day from now on.
2. **Draw the saga** as a table before you write code: state, what can happen, next state, commands. Every state with every event. The empty cells are the bugs.
3. **Write this table as a pure function:** `(state, event) → (state, commands)`. No database, no clock, no network. Test every cell.
4. **Save state and commands in one transaction.** The commands go into a table, the outbox. A small loop reads it and calls the services by HTTP. In M5, only this loop changes.
5. **Take the money** in `payments`. One row for each order, and a key for the bank that comes from the order. Save "I am going to ask" *before* you ask.
6. **Sort the answers of the bank:** yes, no, and "nobody knows". The third one is not a no. You may ask again with the same key, or look with `GET /v1/payments?reference=`.
7. **Give up in time.** At `expires_at`, the order is cancelled, and the goods go back at once. They do not wait for the bank.
8. **Give the money back.** After a cancelled order, `payments` must find out whether it was taken, and return it. It does not stop until it knows.
9. **Decide the last moment.** `payment.succeeded` and the end of the time arrive together. One transaction wins. What must the loser do?
10. **Send the goods:** `shipping` creates a shipment, once.
11. **Show the saga** to operators, step by step.

**Expected behaviour:** you set FakePay to "takes the money and says nothing", and buy. After the time is over, the order is cancelled and the piece is back. You set FakePay to "normal", and the money is back, too.

**Done when**

- [ ] The table of the saga is in the README of `orders`, and a test fails if the code has a cell that it does not
- [ ] A query finds every order for which goods and money do not agree. It runs every hour, and has a metric
- [ ] ADR written: one service that conducts (orchestration), against services that listen to each other (choreography)
- [ ] `saga.test.ts` passes, and the two tests from `reservations.test.ts`

---

## M5 — Messages that arrive

**Objective:** the services talk through Redpanda. Messages can come twice, late or broken, and nobody notices.

**Topics:** [Outbox and idempotent consumers](../../06-backend-architecture/08-outbox-and-idempotent-consumers/), [Kafka](../../06-backend-architecture/06-kafka/), [Retries and dead letters](../../09-background-processing/04-retries-and-dead-letters/)

### Steps

1. **Create the topics** of [asyncapi.yaml](asyncapi.yaml) with 6 partitions and a time to live. The key is the order.
2. **Send the outbox to Redpanda.** Mark a message as sent only after the broker has confirmed it. Then a crash sends it twice, and never not at all.
3. **Keep the order.** Two copies of the relay take messages with `SKIP LOCKED`, and message 2 is faster than message 1. Is this a problem here? Find the pair of messages for which it is.
4. **Write one consumer for all services,** in `messaging`: check the message, open a transaction, remember its ID, do the work, save the new messages into the outbox, commit. And then the offset.
5. **Process a message twice** in a test. And a year later, when its ID is forgotten. What protects you then?
6. **Sort the errors.** Broken for ever: into the dead letters, at once. The database is away for a minute: wait, and do *not* go on to the next message. Why not?
7. **Collect the dead letters** in `orders`, show them, and send them again. Never show the content.
8. **Check `give_up_at`** in `payments`. A command that waited for 20 minutes must not take money.
9. **Kill things:** the relay between "sent" and "marked", a consumer between "commit" and "offset", Redpanda during a sale.
10. **Watch the lag,** in seconds, for each group of consumers.

**Expected behaviour:** you stop Redpanda. Orders are still accepted. You start it again, and after some seconds, all of them are final.

**Done when**

- [ ] Each of the three kills has a test, or a script and a note
- [ ] A runbook "there are dead letters"
- [ ] The schemas are checked in the CI against `asyncapi.yaml`
- [ ] `outbox.test.ts` passes, once also with its commands

---

## M6 — A bank with bad days

**Objective:** the bank needs 30 seconds, or is gone. The shop needs 50 milliseconds.

**Topics:** [Circuit breakers](../../07-performance-scalability/10-circuit-breakers/), [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/)

### Steps

1. **List every call** to another system in a table: time limit, attempts, what happens after the last one. Start with the time that a customer has: 300 ms for everything. What is left for each step?
2. **Set limits for the whole call,** and not only for the connection.
3. **Repeat with care.** Only what is safe to repeat. Longer waiting times, with some chance in them. Never on two levels: three attempts in two places are nine.
4. **Put a circuit breaker** around the bank, with opossum. It opens when half of at least 20 calls have failed, and tries again after `BREAKER_OPEN_MS`. Which answers are failures? A declined card is not.
5. **Tell `orders`.** While the breaker is open, a new order gets `503 payments_unavailable`, and no goods are reserved. How does `orders` know this without asking for each order? And who makes the first call when it is time to try again?
6. **Separate the rooms (bulkheads).** Each system behind a service has its own number of connections. If the bank hangs, `payments` can still read its own database.
7. **Let orders wait.** They were reserved before the breaker opened. When the bank comes back, they are paid, if their time is not over. All of them in the same second?
8. **Test with fake time.** The states of the breaker need no real seconds.

**Expected behaviour:** FakePay is off. After about 20 calls, it is quiet in the log of the bank. Customers hear a clear answer in some milliseconds.

**Done when**

- [ ] The table of all calls is in `docs/`, and the sum of the times fits
- [ ] A graph with the state of the breaker in each copy
- [ ] ADR written: what the shop does when the bank is down, and why it does not collect orders for later
- [ ] `circuit-breaker.test.ts` passes

---

## M7 — A friendly no

**Objective:** ten times more people than you can serve. Nobody waits for an answer that never comes.

**Topics:** [Load shedding](../../07-performance-scalability/11-load-shedding/), [Blast radius](../../14-production-engineering/04-blast-radius/), [Resources and autoscaling](../../11-devops/06-resources-and-autoscaling/)

### Steps

**The waiting room**

1. **Give each ticket a moment** at which it is admitted, when you create it. Not a place in a list that somebody must work through. Then "is it my turn?" is a comparison with the clock, and no job is needed.
2. **Do it in one script,** so that two people never get the same moment. After a quiet hour, the next moment is *now*, and not an hour ago.
3. **Calculate the position** and the waiting time from this moment.
4. **Limit the line.** Somebody who would wait for two hours is happier with a no.
5. **Check the ticket at every order:** customer, sale, and time.
6. **Decide who asks how often.** 50,000 people who ask every second are a load test. `poll_after_seconds` can depend on the position.

**The door**

7. **Count the orders in flight** in the gateway, and refuse above `MAX_ORDERS_IN_FLIGHT`. Before the token is checked, because this costs CPU. Where does the number come from? From a graph, in step 9.
8. **Give the catalogue its own room.** 1,000 orders at once must not make `GET /products` slower. Which things do they share? Connections, the event loop, Redis, the pods themselves.
9. **Draw the curve:** more and more requests, and p99 and good answers per second. Once with the limit, once without. This is the most important graph of the project.

**More machines**

10. **Set requests and limits** from what you measured, and add an HPA for the gateway and `inventory`. How long is it from the first slow answer to the first answer of the new pod? A sale is over by then. So what do you do at 11:50?

**Expected behaviour:** without the limit, all people wait for 10 seconds, and then most of them get an error. With it, most people hear "no" in 20 ms, and the others are served as fast as on a quiet day.

**Done when**

- [ ] The two curves are in `docs/perf/`, on one picture
- [ ] The HPA went up and down again within 10 minutes, and you have the output
- [ ] ADR written: how a fair line works, and what a bot can still do
- [ ] `load-shedding.test.ts` passes

---

## M8 — Promises between services

**Objective:** a change in `inventory` that breaks `orders` is found in the pull request, and not in the sale.

**Topics:** [Contract tests](../../13-testing/06-contract-tests/), [Testing strategy](../../13-testing/01-testing-strategy/)

### Steps

1. **Write down your strategy:** which risk is caught at which level? Unit tests in under 30 seconds, integration tests in under 3 minutes. What do only the acceptance tests see?
2. **Write a contract with Pact** from the view of `orders`: "if I ask to reserve, I need these three fields, and I must be able to handle these two errors". Not the whole answer. Only what `orders` really reads.
3. **Check it in `inventory`,** with real code and prepared data for each state ("a sale with one piece left").
4. **Do the same** for the gateway and `orders`, and for one message: `payments` promises `payment.succeeded`, and `orders` reads it.
5. **Break it.** Rename a field in `inventory`. The build of `inventory` must turn red, and say who needs this field.
6. **Add a field** that nobody asked for. Everything must stay green. Why is this important?
7. **Keep the contracts** as files in the repository. When would you need a Pact Broker?

**Expected behaviour:** no cluster is needed for any of this. It takes seconds.

**Done when**

- [ ] Three contracts: two for HTTP and one for a message
- [ ] The CI refuses a change that breaks one of them. Link the pull request with the red check in your notes
- [ ] `docs/testing-strategy.md` has a table with risks and levels

There is no acceptance file for this milestone. The [rubric](rubric.md#reviewed-by-reading-not-by-a-test) has a checklist.

---

## M9 — One order, one story

**Objective:** "what happened to order 4711?" has one answer in one minute. And a phone rings before customers write.

**Topics:** [Distributed tracing](../../12-monitoring/07-distributed-tracing/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/)

### Steps

1. **Start OpenTelemetry** before everything else in each process. Names: `flashcart-gateway`, `flashcart-orders`, `flashcart-inventory`, `flashcart-payments`, `flashcart-shipping`.
2. **Carry the trace through the outbox.** It is in the message (`traceparent`), because the request is long over when the relay sends it.
3. **Look at one order** in Tempo. Where is the time? Usually it is *between* two spans.
4. **Keep every trace with an error,** all slow ones, and 10% of the rest.
5. **Write the SLI** from the [promise](README.md#the-promise): bad orders ÷ all orders, measured at the gateway. Recording rules `slo:orders_bad:ratio_rate5m`, `…30m`, `…1h` and `…6h`.
6. **Write two alerts:** `OrderBudgetFastBurn` (14.4 times, 1h and 5m, `page`) and `OrderBudgetSlowBurn` (6 times, 6h and 30m, `ticket`), each with a `runbook_url`. Test them with `promtool`.
7. **Add business numbers:** orders per minute, confirmed against cancelled, seconds from reserved to final, and the difference between goods and money. The last one must always be 0.
8. **Build one dashboard for the sale:** people in line, admitted, sold, refused and why, state of the breaker, lag. Somebody who does not know the code must understand it.
9. **Write runbooks:** the bank is down, the lag grows, goods and money do not agree.

**Expected behaviour:** you switch off FakePay, and the alarm comes within three minutes.

**Done when**

- [ ] `promtool test rules` runs in the CI, also with a night without orders
- [ ] The dashboard and all rules come from files
- [ ] You know what one trace costs in bytes, and what 100% would cost during a sale
- [ ] `slo.test.ts` passes

---

## M10 — The sale

**Objective:** 100,000 people, 5,000 pieces, two dead pods, and books that agree.

**Topics:** [Chaos engineering](../../14-production-engineering/07-chaos-engineering/), [Infrastructure as code](../../11-devops/10-infrastructure-as-code/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/), [Capacity planning](../../14-production-engineering/05-capacity-planning/)

### Steps

**Load**

1. **Write the sale as a k6 script:** people come in a wave, look, take a ticket, wait, order, some leave, some click twice. Do not send only orders.
2. **Reach the [targets](README.md#9-performance-targets),** or find out what is full. Change one thing at a time.
3. **Write a capacity plan:** which part is full first, at which number, and what is the next one? What does a sale with ten times more people need, and what does it *not* need?

**Chaos**

4. **Write down the experiments** with hypothesis, steady state, limits and a stop condition:
   - the bank needs 300 ms more
   - one pod of each service dies during the sale
   - Redis restarts, and is empty
   - `orders` and `inventory` cannot reach each other for 30 seconds
5. **Run them during the load** of step 1, and close the books after each one: `total`, sold pieces, payments, shipments.

**Deployment**

6. **Deploy at 100 requests per second** without a failed one. Node keeps connections open for only some seconds by default. What does the proxy in front of it think?
7. **Move cluster and topics to Terraform.** `terraform plan` shows no changes afterwards.
8. **Go back.** A new version of `orders` writes a new field into its messages, and then you return to the old version. What do the messages in between do?

**Disaster**

9. **Lose Redpanda completely,** with all of its topics. Which messages are gone, and how do you find the orders that wait for them? Write RTO and RPO into `docs/dr/`.
10. **Have a game day** with a friend, during a sale. Timeline, and a postmortem without blame.

**Expected behaviour:** after everything that you did, one script says: sold 5,000, paid 5,000, sent 5,000, difference 0.

**Done when**

- [ ] `docs/perf/capacity.md` with the curve, the first three limits, and what each one costs
- [ ] Four experiments with results, and at least one repair that came out of them
- [ ] `docs/dr/` with measured numbers
- [ ] A rollback was done under load
- [ ] `resilience.test.ts` passes with all of its commands, and then all files on a fresh cluster

---

← [Project brief](README.md) · [Hints](hints.md) →
