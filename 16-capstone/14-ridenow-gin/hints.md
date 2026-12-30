# RideNow — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **Ask for each piece of data: what does it cost if it is lost, and what does it cost if it is old?** The answers choose the database for you.
- **A cache may say "maybe", and only a transaction may say "yes".** Everything in Redis is a suggestion here.
- **Work that somebody waits for has a deadline. Work that must happen has a row in a table.** Nothing is in between.
- **Who starts a goroutine must know how it ends.** If you cannot say it in one sentence, do not start it.
- Five services are a lot for one person. Build them in one module with one image, and choose the service with the command.

## M1: five services

- `grpc.NewClient` does not connect. The first call does. For readiness, ask the health service, and not "is there a client?".
- Without a deadline, `ctx.Deadline()` returns `false`. The interceptor of the server can refuse this. In this way, nobody forgets it.
- gRPC sends the deadline along as a time that is left. Pass `ctx` on, and it gets shorter by itself. A `context.Background()` in the middle breaks the chain.
- In a handler of Gin, use `c.Request.Context()`. The `*gin.Context` itself is used again for the next request, so never give it to a goroutine.
- One connection of HTTP/2 carries many calls. kube-proxy shares *connections*. So use `clusterIP: None`, `dns:///name:port`, and a service config with `round_robin`.
- The client asks DNS again when a connection ends. A new pod is found late. `MaxConnectionAge` on the server, for example 5 minutes, makes clients look again.
- Retries in gRPC are configured in the service config. Only for `UNAVAILABLE`, and only for calls that may run twice.
- `DEADLINE_EXCEEDED` and `UNAVAILABLE` become `503`. `CANCELLED`, because the client has gone, is not an error of yours. Do not count it in the SLO.
- golang-jwt: `WithValidMethods`, `WithIssuer`, `WithAudience`, `WithExpirationRequired`, and your own check for `exp − iat` and `role`.
- `h3-go` needs cgo, so the image needs a C library, and building for another architecture is harder. With geohash, you have none of this.

## M2: connections

- A ticket: `GETDEL` in Redis. It is one step, so two pods cannot both get it.
- One goroutine reads, one writes. Both have the same context, and whoever ends first cancels it. `errgroup.WithContext` does exactly this.
- `coder/websocket`: `Ping` waits for the pong, and somebody must be reading at this time, or it never comes. `SetReadLimit` gives `1009` by itself.
- `CloseNow` ends at once. `Close` waits for the other side for some seconds. For a phone that does not answer, only the first one helps.
- The queue: a channel with 32 places, and `select` with `default`. `default` means full, and full means `1013`.
- "Newest position for each driver": a map with a lock, and one goroutine that takes the whole map every 200 ms and puts a new empty one in its place.
- An ack stands for all numbers before it. So remember for each driver the highest number in the group, and send it after the answer of `locations`.
- Comparing times: `recorded_at` is the clock of a phone. Use it only to compare with the *same* phone. For the time to live, use your own clock.
- One connection for each driver: a key in Redis with the connection ID, and a message over Pub/Sub to the pod with the old one. A message may be lost, so each heartbeat checks the key, too.
- Goroutines that stay: `runtime.NumGoroutine()` in a test, before and after. `pprof` shows where they wait.
- Envoy closes connections that are quiet for too long. Heartbeats keep them open. It counts requests for "least request", and one WebSocket is one request for its whole life. This is just what you want.
- Memory: every goroutine begins with a few KB, and every connection has buffers for reading and writing. Measure 1,000 connections, and divide.

## M3: the ring

- The numbers: for four shards and one more, 20% must move. With 100 virtual nodes, the fullest shard has up to 1.4 times the average, and with 500 it is less than 1.25.
- `hash/maphash` has another seed in each process. Two pods would have two different rings. Use the first 8 bytes of SHA-256, or xxHash.
- `sort.Search` finds the first point that is not smaller. After the last one comes the first one again.
- Sort the names before you build the ring, or make sure that the order does not matter.
- Cells: H3 with resolution 6 has about 36 km² for each cell, and resolution 7 about 5 km². For a circle of 5 km, this is about 7 cells, or more than 20.
- Large cells have another problem: at the airport, all cars are in one cell, and so on one shard. What would you do? Write down two ideas. You do not need to build them.
- Members of a geo index have no time to live of their own. Keep a second sorted set for each cell with the time of the last report. Filter when you read, and clean up when you write.
- Where was the driver before? `driver:{id}` says so, and it must be found without knowing the cell. So on which shard is it? Put it on the shard of the *hash of the driver ID*.
- Add first, then remove: for a moment there are two. With remove first, there is none, and nobody finds this car. In the search, the newer report wins.
- Do not remove a ghost with a lock over two shards. It disappears by itself after `LOCATION_TTL_SECONDS`.
- Changing the ring: write into the old and the new one, read from both, wait for `LOCATION_TTL_SECONDS`, forget the old one. No data has to be copied, because after some seconds, every phone has written everything again.
- Two pods with different rings for some seconds: this is harmless during the double phase. So the change has three steps, and each one must have reached all pods before the next one begins.
- `redis.Ring` of go-redis can do a part of this (with rendezvous hashing). Write your own here, and compare afterwards.

## M4: matching

- `GEOSEARCH … ASC COUNT 20` for each cell, then merge. `COUNT … ANY` is faster, but does not give the closest ones.
- One goroutine for each shard, with a context of 100 ms: less than the 150 ms that the caller has. Then there is time left to answer with a part.
- `errgroup` cancels all others after the first error. For "a part is better than nothing", you do *not* want this. Use a plain `sync.WaitGroup`, and collect errors.
- The rider sees rounded positions. Round the *position*, and calculate the distance from the exact one, also rounded. With three decimals, this is about 100 m.
- Yes to an offer, in one statement: `UPDATE offers SET status = 'accepted' WHERE id = $1 AND driver_id = $2 AND status = 'open' AND expires_at > now()`, and with its result, `UPDATE rides … WHERE status = 'searching'`. If the second one finds nothing, roll back.
- A unique index with a condition: `ON rides (driver_id) WHERE status IN ('matched', 'arrived', 'in_progress')`. If your code is wrong, the database still says no with `23505`.
- Cancel and yes at the same time: both lock the row of the ride first. If one locks the offer first, and the other one the ride, you get a deadlock.
- The search loop as rows: `rides.next_look_at`, and workers that take rows with `FOR UPDATE SKIP LOCKED`. When a pod dies, its transaction ends, and somebody else takes the row.
- An offer expires in the database, and not in a timer. A timer only wakes you up.
- "Free" in Redis is a hint. If it says free and it is wrong, the unique index for offers stops it. If it says busy and it is wrong, the driver gets no work. So send it again with every change, and let `dispatch` repeat it from time to time.
- Surcharge: count searches and drivers with the same search as before, and keep the result for each cell for 5 seconds. Calculate in tenths, with whole numbers.
- To prove that work stops: a gauge that goes up at the start of a search and down in a `defer`. Send 100 searches, close all connections after 10 ms, and look at the gauge.

## M5: journeys

- A second tap: the update finds no row, because the status is already the new one. Read the ride. Is it the status that this step would give, and the same driver? Then answer `200`.
- franz-go: commit only after your transaction. `DisableAutoCommit` and commit by hand, or `AutoCommitMarks` and mark what is done. Look at `BlockRebalanceOnPoll` for the case that a partition goes away during your work.
- One receipt for each ride: a unique `ride_id` in `receipts`, in addition to the table of events. The two protect from different mistakes.
- The edge without a group: read all partitions directly, from the end. What was before does not matter, because after connecting, every client asks for its ride first.
- A client can see `ride` with version 3 before version 2. This is why there is a version. The client throws the old one away.
- Pushing positions: `locations` does not know about rides. Who does, on this pod? When a ride becomes `matched`, the edge remembers "send this driver to that rider". It learns it from the event.
- The end of following must not depend on an event that comes late. The status of the ride is checked, too.

## M6: cut off

- Dead and cut off are different. Dead: "connection refused" after 1 ms. Cut off: silence. Only a deadline helps.
- Without a memory, each search waits 100 ms for a shard that is away. With a circuit breaker for each shard, it is 0 ms. See [circuit breakers](../../07-performance-scalability/10-circuit-breakers/).
- CAP is not a label for a system. It is a decision for each operation. RideNow is both.
- A half answer for `dispatch`: offer the ride to somebody who is visible. It is maybe not the closest one. This is fine, and you should say so in a metric.
- After the shards were emptied: `available` is a part of the key that is gone. If the default is "free", drivers with a passenger get offers. Then the unique index saves you, but the rider waits. So the default is "I do not know, ask `dispatch`".
- NetworkChaos with `action: partition` and `direction: both`. An open connection stays open. This is exactly what you want to see.
- Two regions: rides belong to one region, the one of the pickup. Who needs a ride to be known in both at once?

## M7: autoscaling

- The timeline from rain to help: metrics every 15 s, the HPA looks every 15 s, scheduling, image, start, readiness. Easily one minute. So the number for the HPA must leave space for this minute.
- The HPA compares with the *request*, and not with the limit. Without a request for CPU, it does nothing.
- Scaling down waits for five minutes by default (`stabilizationWindowSeconds: 300`). For "back within ten minutes" this is just right.
- Go sees the CPU limit of the container since 1.25. Memory is different: set `GOMEMLIMIT` to about 90% of the limit yourself.
- Throttling: `container_cpu_cfs_throttled_periods_total` divided by `container_cpu_cfs_periods_total`.
- For the edge: connections for each pod, as a custom metric. When it scales up, old connections stay where they are. New pods only fill up with new ones. `MaxConnectionAge` for WebSockets, with some randomness, evens it out.
- `terminationGracePeriodSeconds` must be longer than `DRAIN_SECONDS` and the wait before it.
- k6 needs a machine, too. If its CPU is full, you measure k6.

## M8: seeing

- A long stream of gRPC is one span that never ends. Do not trace `ReportPositions` with the normal interceptor.
- "With a free driver within 2 km": `dispatch` knows it from its first search. Count when the first offer is made, or when 2 seconds are over, whichever comes first. If the search failed, count it as bad.
- Make it two counters, all and bad, and not one histogram. Then the rules are simple.
- `slog` with a handler that adds the trace ID from the context. Then no log line can forget it.
- A label with a driver ID in Prometheus makes 20,000 time series. The name of the shard is fine.

## M9 and M10: breaking and repairing

- Change one thing at a time. With two faults, you learn nothing about either.
- After the death of half of the edge, tickets are the narrow place: 2,500 requests in two seconds, each with a check of a signature and a write to Redis. The limits for each person do not help here. Why?
- The random pause belongs into the client. The server can only spread the goodbye.
- PostgreSQL away for 30 seconds: does your pool come back by itself? Does every pod become "not ready" at the same time? Then the whole system is gone, although half of it could work.
- In an incident: write times first, thoughts later. "23:07 alarm. 23:09 dashboard: loc-2 has no data."
- Going back to the last version is often faster than understanding. You may understand tomorrow.

## Finding a bug

| You see | Look at |
|---------|---------|
| All calls go to one pod of `pricing` | A normal Service, or `pick_first` |
| Goroutines only become more | A read without a context, or a channel that nobody reads |
| `fatal error: concurrent map writes` | The hub, without a lock. `-race` finds it earlier |
| A car is there twice | A ghost after a border. Does the newer one win? |
| A car is missing near a border | Only the own cell was searched, or `ANY` |
| Two pods give different shards | A hash with a random seed, or another order of names |
| Two riders have the same driver | You trusted Redis. Where is the unique index? |
| An offer never expires | A timer in a pod that is dead |
| Searches take 100 ms more, all of them | One shard is away, and you ask it every time |
| The receipt is there twice | A unique event ID, but no unique ride |
| Phones see nothing after a deployment | The edge has a consumer group, so each pod gets only a part |
| The HPA says `<unknown>` | No metrics-server, or no request for CPU |
| p99 is bad, and CPU is at 50% | Throttling |
| The new pods have no work | Old connections. `MaxConnectionAge` |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
