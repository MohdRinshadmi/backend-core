# ParkPulse — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **Confirm late, refuse early.** The gateway has a memory of its own. It can wait and repeat. So never say "yes" too early, and never be afraid of a "not now".
- **Every goroutine needs an answer to one question: who ends it, and who waits until it has ended?** If you cannot answer this, do not write `go`.
- **Memory is a copy.** You may throw the snapshot away at any time. If this sentence is wrong, something is in the wrong place.
- `errgroup` from `golang.org/x/sync` starts the parts of your service together, and ends all of them if one fails.

## M1: foundation

- `binding:"required"` means "is not the zero value". So `occupied: false` and `latitude: 0` are "missing". Use pointers, or your own decoding.
- The standard decoder stops at the first wrong type and at the first unknown field. For a complete list, decode in two steps: first into `map[string]json.RawMessage`, then each field alone. A small set of helper functions is enough, and you use it for every body.
- After the document, read once more. Only `io.EOF` is fine.
- `http.MaxBytesReader` protects while reading. It gives a `*http.MaxBytesError`, which you turn into `413`. Look at `Content-Length` first, so that 2 MB are refused before the key is checked.
- `engine.HandleMethodNotAllowed = true`, and then `NoMethod` for your own body. Gin sets `Allow` itself. `RedirectTrailingSlash = false` stops the redirects.
- `c.FullPath()` is the template of the route. It is empty for unknown paths. Give all of them one common name.
- `SetTrustedProxies`: by default, Gin trusts everybody who sends `X-Forwarded-For`.
- `c.Abort()` stops the following handlers, and not your function. `return` is still your job.
- `defer` in a loop runs at the end of the function. This is how a pool gets empty with `defer rows.Close()`.
- `signal.NotifyContext` in `main`, and everything below gets this context or one of its children.
- For the key of an operator, compare two hashes with `subtle.ConstantTimeCompare`. They always have the same length.
- An unknown email address must take as long as a wrong password. Compare with the hash of a password that nobody has.
- Argon2id with 64 MB for each login: how many logins at the same time fit into 256 MB? A semaphore with two or three places solves it.
- For golang-migrate with pgx 5, the address begins with `pgx5://`.

## M2: ingestion

- The heart of the queue is five lines: `select`, a `case` that sends into the channel, and a `default` that says `429`.
- The channel for the answer needs a capacity of 1. Then the worker can always give its answer and go on, also if nobody is there any more.
- To collect: take the first batch (wait as long as it takes), start a timer, then `select` between "next batch", "timer" and nothing else.
- `INGEST_FLUSH_ROWS` is reached in the middle of a batch. Take the whole batch. "About" is good enough here.
- How many of *my* readings are new? `RETURNING spot_id, recorded_at` gives the rows that were really inserted. If two batches of one flush have the same reading, give it to the first one, and count it as a duplicate for the second one.
- PostgreSQL has microseconds, and Go has nanoseconds. Round once, at the entrance, or a comparison after `RETURNING` finds nothing.
- `ON CONFLICT DO NOTHING` also swallows two equal rows in one statement. `DO UPDATE` does not. It is an error there.
- A list of values with `$1, $2, …` ends at 65,535 parameters. Arrays with `unnest` need three parameters for any number of rows.
- `COPY` into a temporary table, then `INSERT … SELECT … ON CONFLICT`: more steps, and faster from some size on. Measure where this size is on your machine.
- Throughput falls with too many workers, because they wait for the same rows, the same WAL and the same CPU. `pg_stat_activity` shows `wait_event`.
- A deadlock has the code `40P01`. Sorting prevents it. Repeat the transaction once anyway, because it is safe.
- `Retry-After: 1` for all gateways at once brings all of them back at the same moment. Add some chance.
- Since Go 1.25, `GOMAXPROCS` follows the CPU limit of the container. The memory limit does not reach the garbage collector by itself. Set `GOMEMLIMIT` to about 90% of it.

## M3: partitions

- Two instances create the same partition: `pg_try_advisory_lock`, or `CREATE TABLE IF NOT EXISTS`, and best both.
- Creating a partition with `PARTITION OF` locks the parent table strongly. Creating a normal table first and then `ATTACH PARTITION` needs a weaker lock.
- `DETACH … CONCURRENTLY` cannot run in a transaction. It is also not possible if a default partition exists.
- A default partition catches everything. After that, a new partition for the same day cannot be created before its rows are moved. An alert is often the better net.
- A reading without a partition fails with `23514`. Your check for "too old" and "in the future" must come first, and leave room for a job that is some days late.
- Pruning needs the plain column: `recorded_at >= $1 AND recorded_at < $2`. Any function around the column ends it.
- `ORDER BY recorded_at DESC LIMIT 20` without a range *plans* all partitions, but often reads only the newest one. Look for "never executed" in `EXPLAIN ANALYZE`.
- `date_trunc('hour', recorded_at, 'UTC')` does not depend on the time zone of the session. The version with two arguments does.
- `count(*) FILTER (WHERE occupied)` is the numerator for the usage.
- For the usage, the primary key helps if you ask for all spots of the garage at once: `spot_id = ANY(…)`.
- One row needs about 23 bytes of header before your first column. Look at the size of a partition and calculate it for each row. Surprised? This is the strongest argument for a database for time series.

## M4: live numbers

- `UPDATE spots SET … FROM (SELECT DISTINCT ON (spot_id) … ORDER BY spot_id, recorded_at DESC) … WHERE last_reading_at IS NULL OR last_reading_at < …`. A comparison with `NULL` is never true, and every spot begins with `NULL`.
- An `UPDATE` with a join locks the rows in any order. Lock them first with `SELECT … ORDER BY id FOR UPDATE`, or sort them and check the plan.
- Keep `occupied` and `last_reading_at` out of every index, set `fillfactor` below 100, and look at `n_tup_hot_upd`.
- `NOTIFY` is only the bell. Send the ID of the garage, and let the listener load the rest. A message must be shorter than 8,000 bytes, and equal ones in one transaction are sent once.
- At the commit, all transactions with `NOTIFY` wait for one common lock. With 50 transactions per second, you do not notice. With 5,000, you do. This is one more reason for batches.
- `WaitForNotification` needs a connection that belongs only to the listener. Do not take it from the pool.
- The order at the start: first `LISTEN`, then load everything. The other way round, you miss what happens in between.
- To wait: read the pointer to the snapshot *and* the channel in one step, compare the version, and only then sleep. If both are fields of the same snapshot, this is easy.
- `close(ch)` wakes everybody. A second `close` is a panic, so only one goroutine may do it.
- A version that is the same everywhere: make it from the four numbers. Think about what a client misses if the numbers go from A to B and back to A. Does a board care?
- `WriteTimeout` of the server also counts for clients that wait. Give this route more time with `http.NewResponseController(w).SetWriteDeadline`.
- Haversine is six lines. Round only for the answer, and never for the cursor. The cursor needs the distance and the ID.
- In a bubble of `testing/synctest`, an hour takes no time. A real connection to PostgreSQL does not work there. So let the rules and the snapshot not know about PostgreSQL.

## M5: reservations

- Lock the row of the driver first. Then ten requests of one person come one after the other, and the second one finds the hold of the first one.
- Two ways to pick a spot that are right:
  - Try `SKIP LOCKED` first. If it finds nothing, try again *without* it, and wait. Only then say `garage_full`.
  - Lock the row of the garage. Simple and right, and all drivers of one garage wait in a line. Is this a problem with 100 per second in 200 garages?
- After a lock that you had to wait for, check the conditions again. In `READ COMMITTED`, PostgreSQL does this for the row that you lock, but not for other tables in the same statement, such as "there is no hold for this spot".
- The unique index is your net. If it catches something (`23505`), somebody was faster: try another spot. Do not answer `500`.
- "End old holds, then insert" must be two steps in one transaction. The unique index looks at `status`, and not at the time.
- Use `now()` of PostgreSQL for everything about holds. It stands still during a transaction. If you waited two seconds for a lock, `now()` is two seconds old. `clock_timestamp()` is not.
- `ended_at` of an expired hold is `expires_at`, and not the time of the job.
- If a hold is over and no job has run, the answer for `GET /reservations/{reservation_id}` must still be `expired`. Calculate it when you read.
- The row of the spot is locked by workers and by drivers. Always take the locks in the same order: driver, spots by ID, reservations.
- The proof for "never two at the same time": an exclusion constraint on `(spot_id, tstzrange(created_at, ended_at))` in your test database, or a query that joins the table with itself.
- A sensor sees a car, and not whose car. A stranger on a held spot looks like an arrival. Real garages solve this with a barrier, a number plate or a button in the app. Say this in an interview before somebody else does.

## M6: cancellation

- Gin's own context is not the context of the request. If you pass it to pgx, `Done()` is `nil` unless `ContextWithFallback` is on, and nothing is ever cancelled. No error, no warning.
- `net/http` notices that a client has left only after the body has been read to its end. Your decoder does this already.
- `context.Cause` and `errors.Is(err, context.DeadlineExceeded)` tell the two endings apart. An error of pgx contains the reason.
- By default, pgx sets a deadline on the connection when the context ends, and closes it. The next request pays for a new connection. `CancelRequestContextWatcherHandler` from `pgconn` sends a cancel request and can keep the connection. It is set in `BuildContextWatcherHandler`.
- The transaction of a worker belongs to nobody's request. Give it its own context with its own deadline: `context.WithTimeout(workerCtx, …)`. If you need the values of a request, but not its end, there is `context.WithoutCancel`.
- A client leaves while its batch is in the queue. Save it anyway. It will send it again, and all are duplicates.
- `time.After` in a loop makes a timer for each round. For 2,000 clients that wait, use one timer for each and stop it.
- `goleak` from Uber fails a test if a goroutine is left behind.

## M7: metrics and capacity

- A label with an ID makes one time series for each value. 20,000 spots × 12 buckets = 240,000 series.
- `status` is the class, such as `2xx`. The exact code is in the log.
- The queue: depth and capacity as gauges. For the numbers of the pool, write a collector that reads `pool.Stat()` when somebody asks.
- Do not add up percentiles, and do not take their average. Add up the buckets, then calculate.
- `import _ "net/http/pprof"` registers its routes on `http.DefaultServeMux`. Your public server uses Gin, so they are not there. The admin server uses exactly this mux, and `127.0.0.1` or a port that is not published.
- For a profile under load: `go tool pprof -http=:0 "http://localhost:9100/debug/pprof/profile?seconds=30"`. Expect JSON near the top. Go 1.27 has `encoding/json/v2`. Measure whether it helps you, and read what it does differently.
- The backlog: a garage city that was offline for one hour owes you 20,000 × 60 = 1.2 million readings. With 5,000 per second, minus the 333 that arrive anyway, this takes a bit more than four minutes.
- Bytes per day: measure one full partition with `pg_total_relation_size`, and divide by its rows. Do not guess.

## M8: shutdown and image

- The order: not ready → wait → wake up waiting clients → `server.Shutdown(ctx)` → close the queue → wait for workers → stop listener and jobs → `pool.Close()`.
- Closing the queue while a handler still writes into it is a panic. This is why the handlers end first.
- `RegisterOnShutdown` calls a function when `Shutdown` begins. This is a good place to wake up the clients that wait.
- `Shutdown` does not cancel the contexts of requests. If the context of your requests is a child of the one with the signal (`BaseContext`), then SIGTERM cancels all of them at once. Is this what you want?
- Without `exec` form (`ENTRYPOINT ["/parkpulse"]`), the signal goes to a shell. In a distroless image there is none, so the container does not even start.
- The healthcheck without a shell: a command of your own program, `parkpulse healthcheck`, which asks `/healthz` and ends with 0 or 1.
- `gcr.io/distroless/static-debian13:nonroot` has certificates and time zones, and runs as a normal user. `scratch` has neither.
- `vcs.revision` comes from `debug.ReadBuildInfo()`. `.git` must be in the build context, and `git` in the build stage. Look into `.dockerignore`. With `-buildvcs=true`, the build fails instead of being silent.
- `-ldflags="-s -w"` removes the symbols and makes the program about a third smaller. Stack traces of a panic still work.
- Copy `go.mod` and `go.sum` first, run `go mod download`, then copy the rest. A cache mount for `/root/.cache/go-build` makes the second build much faster.
- An image without a shell is hard to look into. `docker debug`, or the tag `debug-nonroot` on your own machine only.

## Finding a bug

| You see | Look at |
|---------|---------|
| `occupied: false` gives `422` | `binding:"required"` |
| `404` instead of `405` | `HandleMethodNotAllowed` |
| Values of another request in the log | The `*gin.Context` was used after the end of its request |
| The service stands still, and the CPU is idle | The pool is empty. Somebody forgot `rows.Close()`, or takes a second connection while holding the first one |
| Batches time out in groups | One reading makes a whole flush fail, or the context belongs to a request |
| `deadlock detected` | Two transactions lock spots in different orders |
| Everything worked until 00:00 UTC | There is no partition for today |
| A query for one day reads all partitions | A function around `recorded_at`, or a parameter with the wrong type |
| One instance shows old numbers | The connection that listens is gone, and nobody loaded everything again |
| A board waits 25 s although a car came | Between looking at the version and going to sleep, the change was lost |
| `garage_full` with free spots | `SKIP LOCKED` skipped rows that a worker had locked |
| Memory grows slowly for days | `/debug/pprof/goroutine?debug=1`, and look for the largest group |
| `docker stop` takes 10 seconds | Waiting clients, or a shell as process 1 |
| `revision` is empty in Docker, and fine on your machine | `.git` is not in the build context |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
