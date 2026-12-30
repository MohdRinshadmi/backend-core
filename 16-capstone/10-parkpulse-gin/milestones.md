# ParkPulse — Build It Step by Step

> Eight milestones from an empty folder to a service that takes a wave of readings standing up. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--a-foundation-in-go) | A foundation in Go | ●●●○ | 4–5 days |
| [M2](#m2--a-counter-with-20-places) | A counter with 20 places | ●●●● | 4 days |
| [M3](#m3--one-rail-for-each-day) | One rail for each day | ●●●○ | 3 days |
| [M4](#m4--the-board-above-the-counter) | The board above the counter | ●●●● | 4 days |
| [M5](#m5--a-promise-with-an-end) | A promise with an end | ●●●● | 3 days |
| [M6](#m6--nobody-works-for-nobody) | Nobody works for nobody | ●●●○ | 2 days |
| [M7](#m7--numbers-for-three-in-the-morning) | Numbers for three in the morning | ●●●○ | 3 days |
| [M8](#m8--leave-quietly-travel-light) | Leave quietly, travel light | ●●●○ | 2–3 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8081 npx tsx --test 16-capstone/10-parkpulse-gin/acceptance/<file>
```

### A folder layout that works

```text
parkpulse/
├── cmd/parkpulse/main.go      # reads the command: serve, migrate, seed. Starts and stops things, nothing else
├── internal/
│   ├── config/                # the only place that reads the environment
│   ├── httpapi/               # Gin: routes, middleware, problem details, decoding
│   ├── ingest/                # queue, workers, flush
│   ├── history/               # partitions, readings, usage
│   ├── occupancy/             # status rules (pure), snapshot, waiting
│   ├── reservations/          # hold, arrive, cancel, expire
│   ├── accounts/              # drivers, gateways, keys
│   └── store/                 # code from sqlc, transactions, pool
├── db/migrations/  db/queries/  sqlc.yaml
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/  docs/threat-model.md
├── grafana/  prometheus/  haproxy/
├── compose.yaml  Dockerfile  .golangci.yml  go.mod  go.sum  openapi.yaml
```

**Rule of thumb:** only `httpapi` imports Gin. All other packages take a `context.Context` as the first parameter, and know nothing about HTTP.

---

## M1 — A foundation in Go

**Objective:** a service that starts, fails and logs properly, with accounts, garages and keys.

**Topics:** [HTTP](../../01-http-fundamentals/01-http/), [Request lifecycle](../../01-http-fundamentals/04-request-lifecycle/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [Connection pools](../../04-databases/08-orms-and-connection-pools/), [Configuration](../../14-production-engineering/01-configuration/), [Structured logging](../../12-monitoring/02-structured-logging/), [Integration tests](../../13-testing/04-integration-tests/), [Linting](../../15-development-workflow/06-linting-and-static-analysis/)

### Steps

**Start and stop**

1. **Create the module** with `go mod init`, and take the versions from the [baseline](../BASELINE.md#1-versions). Commit `go.sum`. Add golangci-lint with at least `errcheck`, `gosec` and `contextcheck`.
2. **Write `config`:** one struct, filled once from the environment. Collect *all* problems with `errors.Join`, print the names and never the values, and end with a code that is not 0.
3. **Keep `main` small.** It builds the parts, passes them to each other, and waits for a signal. No global variables, no `init()`. What you pass in, a test can replace.
4. **Create your own `http.Server`** with `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout` and `IdleTimeout`. Write down what each one protects from. `router.Run()` is for examples only.
5. **Write `compose.yaml`:** PostgreSQL, a container that runs `parkpulse migrate` and ends, and then the service twice, on the ports 8081 and 8082. HAProxy listens on 8080, asks both for `/readyz`, and has a `timeout server` that is longer than the longest wait for a change.

**The way of a request**

6. **Begin with `gin.New()`,** and add your own middleware in this order: request ID, access log, recovery, security headers, body limit, credentials, route. Write down why the order is like this. Where does a request with 2 MB and without a key stop, and is it in the log?
7. **Turn a panic into problem details.** `gin.CustomRecovery` helps. The stack belongs in the log and in the error tracker, and never in the answer.
8. **Close the gaps of the router:** `405` with `Allow` is off by default. So is JSON for `404`. A slash at the end gives a redirect that nobody ordered.
9. **Write one function that decodes a body.** It checks the media type (`415`), the syntax (`400`), that nothing follows after the document (`400`), unknown fields, types and rules (`422`) — and it reports *all* wrong fields, with paths such as `levels[1].spots`. This is more work than in other languages. See [hints](hints.md#m1-foundation).
10. **Write handlers that return an error,** and one place that turns errors into problem details. A handler that writes an error itself is a handler that forgets `return`.
11. **Log with `log/slog`** as JSON: request ID, route template, status, duration. Put the logger into the context, so that a log line deep in `store` has the request ID, too.

**The database**

12. **Write migrations** with golang-migrate, and queries in SQL. sqlc makes Go code out of them. In the CI, run it again and fail if the code changes.
13. **Size the pool on purpose:** `2 instances × 20 + reserve` must fit into `max_connections`. Set `statement_timeout` as a second net behind the context. Write an ADR with the formula.
14. **Show the pool in the metrics:** in use, idle, max, and the time that requests waited. This last number is the first one that you will look at when something is slow.
15. **Test with a real PostgreSQL** from testcontainers-go. One container for all tests, one schema or database for each test, `t.Parallel()` everywhere.

**The things**

16. **Add accounts, garages, spots and gateways.** Keys are random with at least 128 bits, shown once, stored as SHA-256. Compare the operator key in constant time. All spots are `unknown` for now, so a simple query is enough for the numbers. `GET /me/reservations` exists already, and gives an empty page.
17. **Finish the CI:** `go vet`, golangci-lint, `go test -race`, `govulncheck`, image build, OpenAPI lint. Under 10 minutes.

**Expected behaviour:** a body with eight mistakes gives one answer with eight entries.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone
- [ ] `go test -race ./...` passes with `-count=3 -shuffle=on`
- [ ] No package except `httpapi` imports Gin, and a linter rule checks it
- [ ] ADR written: size of the pool. The order of the middleware is documented in the code
- [ ] `foundation.test.ts` passes with `--test-name-pattern "M1"`

---

## M2 — A counter with 20 places

**Objective:** take 5,000 readings per second, save them in a few transactions, and stay calm at 25,000.

**Topics:** [Load shedding and backpressure](../../07-performance-scalability/11-load-shedding/), [Worker threads and cluster](../../07-performance-scalability/03-workers-and-cluster/), [Scaling](../../07-performance-scalability/05-scaling/)

### Steps

1. **Do it the simple way first:** one request, one transaction. Measure with k6 how many readings per second you reach, and where the time goes. Keep the numbers. You need them for your ADR.
2. **Decide what `200` means.** If you answer when the batch is in memory, it is fast, and a crash loses what you have confirmed. ParkPulse answers after the `COMMIT`. So the handler has to wait for a worker.
3. **Build the queue:** a channel with a capacity of `INGEST_QUEUE_BATCHES`. An entry is a batch, plus a channel with space for one answer.
4. **Never wait at the door.** `select` with `default`: if there is no space, answer `429` with `Retry-After`. An unbounded queue would only hide the problem until the memory is full.
5. **Start `INGEST_WORKERS` goroutines.** Each one takes a batch, then collects more until it has `INGEST_FLUSH_ROWS`, or until `INGEST_FLUSH_MS` are over. Then it writes everything in one transaction.
6. **Write with one statement:** `INSERT … SELECT … FROM unnest(…) ON CONFLICT DO NOTHING RETURNING …`. Each batch wants to know its own numbers, although it shares the statement. How do you count a reading that is in two batches of the same flush?
7. **Compare with `COPY`.** It is faster, and it knows no `ON CONFLICT`. Measure both with your batch sizes, and decide in the ADR.
8. **Sort before you write.** Two workers that touch the same spots in different orders lock each other out.
9. **Separate the bad from the good.** Unknown spot, too old, in the future: rejected with its index. The rest is saved. Load the spots of a garage once, and not for each batch.
10. **Separate your failure from theirs.** If the transaction fails, every batch in it gets `503`. If it fails because of *one* reading, you have forgotten a check.
11. **Choose the number of workers by measuring:** 1, 2, 4, 8, 16. Draw the curve. It becomes flat, and then it falls. Do you know why?
12. **Measure with one and with three instances,** and write down what is not three times faster.

**Expected behaviour:** 200 small batches from 8 gateways need about 25 to 50 transactions. A burst of 100 large ones gives some `200`, some `429`, and nothing else.

**Done when**

- [ ] Five times too much load for a minute: memory stays under 256 MB, and afterwards everything is normal within seconds
- [ ] You killed the process with SIGKILL during a load, and every batch with `200` was there
- [ ] A test with `-race` runs 50 goroutines against the queue
- [ ] ADR written: when do we say `200`, with three options and their numbers
- [ ] `ingest.test.ts` passes, and `foundation.test.ts` with `--test-name-pattern "M1|M2"`

---

## M3 — One rail for each day

**Objective:** a table that grows by 29 million rows a day, and a clean-up that takes milliseconds.

**Topics:** [Replication and sharding](../../04-databases/10-replication-and-sharding/), [Query plans](../../04-databases/04-query-plans/), [SQL vs NoSQL](../../04-databases/02-sql-vs-nosql/)

### Steps

1. **Try the opposite first.** Fill a normal table with 10 million rows, and delete the oldest million. Write down the time, the WAL and the size of the table afterwards.
2. **Partition by day** of `recorded_at`, in UTC. The partition key must be a part of the primary key. Here it is already.
3. **Write a function that knows which partitions are needed:** from 7 days ago to 7 days ahead. It is pure, and gets the current time as a parameter. Test the last day of February and the end of a year.
4. **Create what is missing** at the start, before you say "ready", and then every hour. Two instances do it at the same moment. This must not be an error.
5. **Drop what is older than 30 days.** `DROP TABLE` on a partition needs a strong lock on the whole table, if only for a moment. Set a `lock_timeout`, and try again later. Or detach it first with `CONCURRENTLY`.
6. **Decide against a default partition,** or for it, with a reason. What happens to a reading that finds no partition, and who notices it?
7. **Raise the alarm early:** a metric with the number of days that are prepared, and an alert below 3. The bug "no partition for tomorrow" always comes at midnight.
8. **Write the queries for the history.** Look at `EXPLAIN`: how many partitions does each one touch? Then write the same condition with `date_trunc('day', recorded_at) = …`, and look again.
9. **Calculate the usage per hour** with one query. Seed 10 million rows, and bring it under 500 ms. Is the primary key enough?
10. **Compare with a database for time series** in an ADR, for example TimescaleDB: insert speed on your machine, size on disk, what you gain, and what you must operate.

**Expected behaviour:** a query for two days touches two partitions. Dropping a day with 3 million rows takes less than 100 ms.

**Done when**

- [ ] `docs/explain/` shows the plans for the history of a spot, the usage, and the insert
- [ ] A test with a fake clock runs the job over 60 days, and there are never gaps or leftovers
- [ ] ADR written: partitions in PostgreSQL against a database for time series, with your own numbers
- [ ] `partitions.test.ts` passes, and all of `foundation.test.ts`

---

## M4 — The board above the counter

**Objective:** live numbers for 500 requests per second, without a query, and right on every instance.

**Topics:** [Scaling](../../07-performance-scalability/05-scaling/), [Caching strategies](../../05-caching/02-caching-strategies/), [Measuring performance](../../07-performance-scalability/01-measuring-performance/)

### Steps

1. **Write the rules for the status as a pure function:** newest reading, active hold, and the current time go in, and one of four words comes out. The table is in the [contract](openapi.yaml). Test all combinations.
2. **Save the newest state in `spots`,** in the same transaction as the readings, and only if the reading is newer than the one that is there. Several readings for one spot in one flush are normal: pick the newest one first.
3. **Load a snapshot at the start:** for each garage the spots, their state and their holds. Every request reads from it. It never changes. A new one replaces it with `atomic.Pointer`, so that nobody has to lock.
4. **Tell the others.** `NOTIFY` in the same transaction, with the ID of the garage. It is delivered only if the transaction commits. Every instance listens with a connection of its own, and loads the garages that have changed.
5. **Do not trust it alone.** The connection breaks, and what was said in the meantime is gone. After a reconnect, load everything. And load everything once a minute anyway.
6. **Remember that time changes numbers, too.** A sensor becomes silent, or a hold ends, and no message comes. So calculate again every second. Measure how long this takes for 20,000 spots.
7. **Search in memory.** 200 garages are nothing for a loop. Calculate the distance on a sphere, and the 180th meridian is no special case.
8. **Let clients wait.** With `after`, a request sleeps until the version changes. Each garage has a channel that is closed when something changes. Closing wakes up everybody at once. Then there is a new channel for the next change.
9. **Look at the version first, and only then go to sleep** — in the right order. Otherwise a change in between is lost, and somebody waits for 25 seconds.
10. **Make the version the same on all instances.** A counter in memory is not.

**Expected behaviour:** a car leaves. Within a second, ten boards on two instances show one more free spot.

**Done when**

- [ ] A benchmark shows the time for one search and for a new snapshot, with the number of allocations
- [ ] You cut the listening connection with `pg_terminate_backend`, and the numbers were right again after a few seconds
- [ ] A test uses `testing/synctest` for "a sensor becomes silent", and needs no real time
- [ ] ADR written: numbers in memory with `NOTIFY`, against Redis, against a query each time
- [ ] `occupancy.test.ts` passes. The test with `SECOND_URL` also needs M5

---

## M5 — A promise with an end

**Objective:** one spot, one driver, 15 minutes. Exactly.

**Topics:** [Idempotency](../../01-http-fundamentals/16-idempotency/), [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Scheduling and cron](../../09-background-processing/06-scheduling-and-cron/)

### Steps

1. **Let the database say no.** Two partial unique indexes: one held row for each spot, and one for each driver. Everything else is comfort.
2. **Pick a spot from the table, and not from the snapshot.** The snapshot may be a second old. It is good enough for a board, and not for a promise.
3. **Choose how fifty drivers get three spots.** They must not all wait for the same row, and nobody may hear `garage_full` while a spot is free. `FOR UPDATE SKIP LOCKED` solves the first problem, and creates the second one: a worker that saves readings also locks rows. Find a way that is right, and prove it with a test under load.
4. **Make a hold that is over mean nothing,** also if no job has cleaned up. An index cannot contain `now()`. So whoever wants a spot ends old holds first, in the same transaction.
5. **Write the job that ends holds** for everybody who only looks. It works in small groups, and two instances do not disturb each other.
6. **Decide which clock counts.** Two instances and a database have three. Use one of them for `created_at`, `expires_at` and every comparison.
7. **Let cars arrive.** The worker sees "occupied" for a spot that is held, and the time of the reading lies in the hold: the reservation becomes `arrived`, in the same transaction.
8. **Think about the opposite:** a late reading says that the spot was taken *before* the hold began. What does the driver see? The contract has an answer. Do you like it? Write down what a real product would do.
9. **Cancel only what is still held.** One `UPDATE` with a condition. A cancellation that is repeated must not end the hold of the next driver.
10. **Honour `Idempotency-Key`,** as in the [baseline](../BASELINE.md#2-shared-api-conventions). Reserve the key first, and store the answer in the same transaction as the reservation.
11. **Write a test that is unfair:** 50 goroutines reserve, 10 cancel, sensors report, holds end. Afterwards, no moment had two holds for one spot. How can you prove this from the table?

**Expected behaviour:** 50 requests, 3 times `201`, 47 times `409`.

**Done when**

- [ ] You stopped the job, and holds still ended on time
- [ ] The number of deadlocks in `pg_stat_database` is 0 after your unfair test
- [ ] ADR written: how a spot is picked, with the time that requests waited for locks
- [ ] `reservations.test.ts` passes, and `occupancy.test.ts` with `SECOND_URL`

---

## M6 — Nobody works for nobody

**Objective:** a client leaves, and within a second its goroutine, its query and its connection are free.

**Topics:** [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/), [Request lifecycle](../../01-http-fundamentals/04-request-lifecycle/), [Connection pools](../../04-databases/08-orms-and-connection-pools/)

### Steps

1. **Follow the context.** `c.Request.Context()` goes from the handler to pgx. Never pass the `*gin.Context` itself, and never store it: Gin uses it again for the next request.
2. **Give every request an end.** A middleware sets a deadline of `REQUEST_TIMEOUT_MS`. Waiting for a change needs another one.
3. **Tell two endings apart.** "The client left" is counted, and nobody reads the answer. "The time was up" is a `503` with `query_timeout`.
4. **Look at what pgx does** when a context ends. By default, it closes the connection. Pull out 100 clients and count the new connections. Then decide whether you want it to send a cancel request instead.
5. **Watch PostgreSQL** during the test: `SELECT state, query FROM pg_stat_activity`. The query must disappear there, too, and not only in Go.
6. **Find the place where the request's context is wrong.** One transaction contains the batches of ten gateways. If it uses the context of the first one, and this one leaves, then all ten fail. What is the right context here?
7. **Give the answer to somebody who has left.** The worker writes the result into the channel, and nobody reads it. Will the worker wait for ever?
8. **Look for leaks.** Start 1,000 waiting clients, cut them off, and compare the number of goroutines before and after. Go 1.27 has a profile named `goroutineleak`.

**Expected behaviour:** a table is locked for ten seconds. The history answers `503` after two, the live numbers do not notice anything, and the pool is not empty.

**Done when**

- [ ] The linter `contextcheck` is on, and every `context.Background()` outside of `main` has a comment that gives the reason
- [ ] You saw a query disappear from `pg_stat_activity` when `curl` was stopped
- [ ] `cancellation.test.ts` passes, once also with `DB_LOCK_CMD`

---

## M7 — Numbers for three in the morning

**Objective:** somebody who has never seen the code finds the problem with the dashboard, and you know what breaks first.

**Topics:** [Metrics and Prometheus](../../12-monitoring/04-metrics-and-prometheus/), [Histograms and percentiles](../../12-monitoring/05-histograms-and-percentiles/), [Dashboards](../../12-monitoring/06-dashboards/), [Error tracking and profiling](../../12-monitoring/10-error-tracking-and-profiling/), [Capacity planning](../../14-production-engineering/05-capacity-planning/), [Measuring performance](../../07-performance-scalability/01-measuring-performance/)

### Steps

1. **Add RED metrics as middleware:** requests, errors, duration, for each route *template*. What is the template of a path that does not exist?
2. **Choose the buckets by your targets:** 50, 100, 250 and 500 ms must be bounds. A percentile is only as exact as the bucket that it falls into.
3. **Add the metrics of the contract,** and look at each one with a question: which decision does it help with? If you find none, delete it.
4. **Calculate p99 over both instances** with `histogram_quantile` over the sum of the buckets. Then calculate the average of the two p99 values, and see how wrong it is.
5. **Build the dashboard from a file in the repository.** Three rows: do users suffer? Is the queue filling up? What is the database doing? The title of a panel is a question.
6. **Write alerts for symptoms:** the queue is over 80% for a minute, 5% of the batches get `429`, fewer than 3 days are prepared, a third of the sensors in a garage is silent. For each one a page in `docs/runbooks/`.
7. **Send unhandled errors** to GlitchTip, with the version and the request ID. Cause one on purpose.
8. **Open `pprof` on the admin port.** It must not exist on the public one. The standard import registers it on the default mux, so do not use that one for anything public.
9. **Make a CPU profile** of the ingestion under load, and find the three most expensive functions. Improve one of them. Compare before and after with `benchstat`.
10. **Write the k6 scripts** for all targets in [section 9](README.md#9-performance-targets), and save the results in `docs/perf/`.
11. **Write `docs/perf/capacity.md`:** readings per second for each core, rows per second that PostgreSQL takes, bytes per day, 40% headroom. Then the forecast for three times as many garages: what is full first, when, and what will you do? How long does it take to work off the backlog of an hour?

**Expected behaviour:** you start the overload test, and somebody else says after one minute what is going on, only from the dashboard.

**Done when**

- [ ] All targets are reached, or `docs/perf/` says why not
- [ ] The dashboard is checked in the CI, and a screenshot is in `docs/`
- [ ] Every alert has fired once
- [ ] `metrics.test.ts` passes, once also with `ADMIN_URL`

---

## M8 — Leave quietly, travel light

**Objective:** a deployment at 17:30 that nobody notices, with an image that contains almost nothing.

**Topics:** [Containers](../../11-devops/01-containers/), [Docker images](../../11-devops/02-docker-images/), [Startup and warm-up](../../14-production-engineering/03-startup-and-warm-up/), [Dependencies and the supply chain](../../08-security/12-dependencies/), [Git internals](../../15-development-workflow/01-git-internals/), [Dependencies and versioning](../../15-development-workflow/08-dependencies-and-versioning/)

### Steps

**Leaving**

1. **Catch SIGTERM** with `signal.NotifyContext`. First, `/readyz` says `503`, and everything else goes on for `SHUTDOWN_DELAY_MS`. HAProxy needs this time to notice. How long is it with your interval and your number of failed checks?
2. **Wake up the clients that wait.** `Shutdown` waits for open requests, and a client with 25 seconds of patience is an open request. Answer them with the current numbers.
3. **Then follow the way of the data:** close the door, let handlers finish, close the queue, let workers save the rest, stop the jobs, close the pool. Each step has its own part of the time. What happens in the wrong order? Try it.
4. **Wait for `Shutdown` in `main`.** `ListenAndServe` comes back at once, and a `main` that ends takes everything with it.
5. **Make a second signal end it immediately.** Somebody who presses Ctrl+C twice means it.

**Arriving**

6. **Say "ready" only when it is true:** the schema has the version that this build needs, the pool has open connections, partitions exist, the snapshot is loaded. Log how long each step took.
7. **Do not migrate at the start** of the service. Two instances would do it at the same time, and a rollback would be a surprise.

**Travelling light**

8. **Write the Dockerfile in two stages.** The first one downloads modules, then copies the code, then builds with `CGO_ENABLED=0` and `-trimpath`. The second one is a distroless image that contains your program. Change one line of code: how many seconds until the new image is there?
9. **Run as a normal user** with a read-only file system, without capabilities. There is no shell in the image. So how does the healthcheck in Compose work?
10. **Let the program know its commit.** Go writes it into the build information if it can see the Git repository. Check that this also works inside of Docker, and that the build *fails* if it does not.
11. **Watch your dependencies:** Renovate with groups, `govulncheck` and Trivy in the CI, tags with semantic versions.
12. **Deploy under load.** k6 sends readings and searches through HAProxy while you replace one instance after the other. Count the failed requests. Zero is possible.

**Expected behaviour:** `docker stop` takes about two seconds with the values for tests, and the log shows each step.

**Done when**

- [ ] A rolling restart under load: no failed request, no lost reading
- [ ] The image is under 30 MB, and `docker image inspect` shows a user that is not root
- [ ] `docker history` shows no secret and no build tool
- [ ] `shutdown.test.ts` passes with all of its commands

---

← [Project brief](README.md) · [Hints](hints.md) →
