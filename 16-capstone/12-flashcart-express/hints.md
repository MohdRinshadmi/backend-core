# FlashCart — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **For every arrow between two systems, ask: what if the process dies here?** If you have an answer for each arrow, you are nearly finished.
- **Save the intent, act, save the result.** With this order, somebody can always clean up after a crash.
- **"I don't know" is an answer.** A timeout is not a no. Most lost money in payment systems comes from this mistake.
- **A no must be cheaper than a yes,** because there are twenty times more of them.
- Nobody can make "exactly once" happen on a network. "At least once" plus "the second time changes nothing" looks the same from outside.

## M1: five services

- npm workspaces: `npm ci` once at the root, and `tsc --build` with project references builds only what has changed.
- `jose` checks tokens with a list of keys. Give it `algorithms`, `issuer`, `audience` and `requiredClaims`. The defaults do not check everything.
- A token for the inside: `aud` is the name of the target service, `sub` is the customer, 60 seconds. Every service has the public keys of those who may call it, and nothing else.
- Express 5 passes errors of async handlers on. The error handler has four parameters, and comes last.
- `405`: Express only knows "no route". Add `router.all(path, …)` after the real methods, with `Allow`.
- A proxy must not pass on everything. Remove what comes from outside and looks like yours. Set it again yourself.
- Node's `fetch` keeps connections open. Set the number for each target with an `Agent` or `Pool` from `undici`.
- `AbortSignal.timeout(ms)` is a limit for the whole call, also for reading the body.
- One PostgreSQL server with five databases: calculate `services × copies × pool` before you wonder about "too many clients".

## M2: exactly ten

- The hot row in PostgreSQL: each `UPDATE` waits for the commit of the one before. With 2 ms for a commit, one row can do about 500 per second. More connections change nothing.
- A Lua script runs alone. Nothing happens between its lines. This also means that a slow script stops everybody. No loops over all customers.
- What the script needs: the counter, a hash with "how many has this customer", and a key for this order. It returns one word: `ok`, `sold_out`, `limit_reached`, or `unknown_stock` if the counter does not exist.
- `maxmemory-policy noeviction`. A cache may throw things away. A counter may not.
- Redis with `appendfsync everysec` can lose the last second. So "Redis is persistent" does not solve F8.
- The hole after a wipe: a "yes" from the old counter arrives in PostgreSQL after the new one was built. The epoch is a number for "which counter said yes":
  - Redis gives the epoch back with its "yes".
  - The insert is `INSERT … SELECT … FROM sales WHERE id = $1 AND stock_epoch = $2 FOR SHARE`. No row means that the yes is worthless. Try again.
  - Whoever builds the counter raises `stock_epoch` first, in PostgreSQL, and counts after that.
- Why `FOR SHARE` and not `FOR KEY SHARE`? The second one does not stop an `UPDATE` of a normal column. Then the hole is still there.
- The order row is saved *before* the call to `inventory`. If a pending order has no reservation after some seconds, a job asks again with the same order ID, or cancels it. Both are safe, because everything is repeatable.
- `UPDATE orders SET status = 'cancelled' WHERE id = $1 AND status = 'pending'`: one row or none. This is how two copies of a job, and a job and a message, agree on one winner.
- The comparison between Redis and PostgreSQL sees orders that are half finished: counted in Redis, and not saved yet. Look twice, some seconds apart. Repair only a difference that stays. Or raise the epoch and build again.
- The first request with a key is still running: `409 idempotency_request_in_progress`. What if that process has died? The row needs a time, after which somebody else may continue.

## M3: hot keys

- "Only one asks" (single flight): keep the *promise* in a map, and not the value. Everybody awaits the same one. Remove it when it is done, also after an error.
- Take the old value while one request gets the new one. Then nobody waits, not even once per second.
- The flag "sold out" for one second in memory saves nearly all trips to Redis. It also means that a piece that has come back is invisible for one second. Is this a promise that you have broken? The contract says no.
- A part for each customer: a hash of their ID, modulo `STOCK_PARTS`. Not a random number, because then the limit is in many places.
- The last pieces: with all parts in one Redis, the script can look at all of them, and take one piece here and two there. Release must know from where they came.
- With parts on several Redis servers, a script sees one server. Then "three from three parts" is a small saga of its own: take, take, fail, give back. In between, somebody else hears "sold out", and it is not true.
- `INFO stats` has `total_commands_processed`, and `INFO commandstats` shows the time for each command.

## M4: the saga

- States and events as a type with `switch` and `never` at the end: TypeScript finds the empty cells.
- The key for the bank: the ID of the order. Not of the attempt.
- `payments` has its own small list of states: `asking`, `taken`, `declined`, `unknown`, `returning`, `returned`. A `refund` that finds `asking` or `unknown` must not answer "done".
- First `GET ?reference=`, and if there is nothing, is it safe to say "never taken"? Not if your own request is still on its way. Stop asking for money first. Then wait longer than your own timeout. Then look.
- The last moment: the transaction with `WHERE status = 'pending'` that comes first, wins. If `payment.succeeded` loses, the answer is a `payment.refund` command, in the same transaction that notices it.
- `ends_at` of the sale is not `expires_at` of an order. An order that began in time may be paid after the end.
- Goods go back at once, money later. So a saga can be `compensating` for an hour, while the order has been `cancelled` for a long time. This is fine.
- Do not compare clocks of two machines for a decision. `now()` of one database is one clock.

## M5: messages

- `@confluentinc/kafka-javascript` looks like kafkajs, and is not the same. `autoCommit` belongs to the consumer and not to `run`. The default commits every 5 seconds, whether your work is done or not. Set it to `false`, and commit offset **+ 1**.
- Producer: `acks: -1` and `idempotent: true`.
- Where order matters: `payment.charge` and `payment.refund` of the same order. If the refund is first, a naive consumer says "nothing to return", and then takes the money.
- One relay at a time (`pg_try_advisory_lock`), or a relay for each group of keys. `SKIP LOCKED` with several relays loses the order.
- The memory of IDs: insert `(consumer, message_id)` in the same transaction as the work. If the insert finds a duplicate, commit and go on.
- When you delete old IDs, the state must protect you: "is this order still pending?" A good consumer has both.
- Temporary error: do not commit, wait, and try the same message again. The partition stands still, and this is right: the next message needs the same database. Pause the consumer for this, so that it stays in its group.
- Dead letter: topic, partition, offset, consumer, error. If you save the message for the replay, save it where only `orders` can read it, and never print it.
- A replay sends the same bytes with the same key. If the reason is still there, it comes back as a new dead letter. This is correct.
- `traceparent` is in the body here, because the HTTP proxy that the tests use cannot see headers.

## M6: the breaker

- opossum counts what your function *throws*. Return a declined card as a value, or use `errorFilter`.
- `volumeThreshold: 20`, `errorThresholdPercentage: 50`, `resetTimeout: BREAKER_OPEN_MS`, and look at `rollingCountTimeout`. If your calls are slow, 20 calls may not fit into the window, and it never opens.
- opossum's own `timeout` ends the waiting, and not the request. Pass an `AbortSignal` to `fetch`, or old requests fill your connections.
- Each copy has its own breaker. With two copies, the bank sees two test calls. This is fine.
- `orders` can keep "is the bank open?" in memory: ask `payments` once per second, or let it tell you with a message. If the breaker wants to test, let some orders through. Otherwise, nobody ever makes the first call.
- Time for the customer: gateway 300 ms > orders 250 ms > inventory 200 ms. If the inner limit is longer than the outer one, you work for somebody who has left.
- Full jitter: `Math.random() * delay`. When the bank comes back, 500 waiting orders must not come at the same moment.

## M7: waiting and refusing

- The moment of a ticket: `at = max(now, last + 1000 / rate)`, and then `last = at`. One key for each sale, one script. This is the same idea as the rate limiter GCRA.
- Position is about `(at - now) × rate`. The line is full when this is larger than `waiting_room_size`.
- Take the time from Redis (`TIME`) in the script. Your gateways do not have exactly the same clock.
- People who leave the line leave a hole. The rate that really arrives is lower than the one that you allow. Measure it, and set the number a bit higher.
- A sale starts at 12:00:00, and everybody clicks at 12:00:00. A fair way: let people take tickets from 11:50, and mix them at 12:00. This is a good extension.
- In flight: a counter that goes up at the start and down on `close` of the response, not on `finish`. `finish` never comes if the client has left.
- `Retry-After` with the same number for all brings all of them back together. Add some chance.
- An HPA looks every 15 seconds, and a pod needs time to start. A sale needs a schedule, and not a reaction.
- CPU limits and Node: a process that uses up its share after 20 ms stands still for the other 80 ms. In p99, you see this at once.

## M8: contracts

- A contract says what the consumer *reads*, and not what the provider *has*. Matchers (`like`, `eachLike`, `integer`) check the type. An exact value is needed only where your code compares it.
- "State" is preparation: `a sale with one piece left` is a function in the test of the provider.
- An extra field in the answer must not break anything. So consumers must not use `strict()` for answers of other services. Your own public input is strict.
- `can-i-deploy` of the Pact Broker answers "may this version go to production?". With one repository, the CI answers it already.

## M9: tracing and alerts

- Load the instrumentation before Express: `node --import ./otel.js`.
- Producer and consumer spans: the work of a relay has nothing to do with the request, so its own span would start a new trace. Use the saved context as the parent.
- 14.4 × 0.001 = 1.44% bad orders. This is little. At night, with 10 orders per hour, one bad one is 10%. Your alert needs a smallest number of orders.
- "Goods and money do not agree" is not an SLO. It is a bug, and one single case is enough for an alert.

## M10: the sale

- Node closes quiet connections after 5 seconds (`server.keepAliveTimeout`). A proxy that keeps them longer sends a request into a connection that is closing. Set your time longer than the one of the proxy.
- Stop in this order: not ready, wait for some seconds, stop taking new requests, finish, commit offsets, close pools.
- A consumer that leaves properly gives its partitions back at once. One that is killed keeps them until `session.timeout.ms` is over.
- k6: `ramping-arrival-rate`, and not `vus`. Virtual users wait for slow answers, so the load gets smaller exactly when it gets interesting.
- Close the books with SQL over all databases: orders, reservations, payments, shipments. Four numbers, and the differences.
- After the loss of all topics, the outbox still has everything that was sent since its last clean-up. Keep it for some days.

## Finding a bug

| You see | Look at |
|---------|---------|
| 11 of 10 sold | Two commands instead of one script, or the insert without the epoch |
| Pieces are missing for ever | A crash after the "yes" of Redis. Who cleans up? |
| Pieces come back twice | Release without looking at the status of the reservation |
| "Sold out", and then somebody gets one | Parts of the counter, or the flag in memory |
| Money for a cancelled order | Refund before charge, or a timeout that you treated as a no |
| Money twice | A new key for each attempt |
| Orders hang in `pending` | Outbox, lag, dead letters, in this order |
| The breaker never opens | Size of the window, or your function returns errors instead of throwing |
| The breaker opens for declined cards | The same, the other way round |
| Some `502` or `503` during a deployment | `keepAliveTimeout`, `preStop` |
| p99 is bad, and CPU is at 40% | CPU throttling, or a pool that is too small |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
