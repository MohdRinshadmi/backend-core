# ParcelTrack — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **Redis carries news, PostgreSQL carries facts.** If a message in Redis says "look again" and not "this happened", then a lost, doubled or disordered message does no harm.
- **The same pattern appears twice.** Live streams and webhooks both need: write in the transaction, tell others after the commit, and look regularly for what was forgotten.

## M1: Express 5

- The error handler needs exactly four parameters, even if you do not use `next`. ESLint may want an exception for it.
- `express.json()` creates errors with a `type`: `entity.parse.failed` (400) and `entity.too.large` (413).
- `app.route(path).get(…).all(…)` is a place for `405` and `Allow`.
- `req.query` can only be read. The query `status[$ne]=x` arrives as a field with the name `status[$ne]`, so your check for unknown fields finds it.
- `app.disable("x-powered-by")`.
- Behind nginx, set `trust proxy` to exactly your proxy, and not to `true`.
- The idle timeout of Node's server (5 s by default) should be *longer* than that of nginx. Otherwise nginx sometimes uses a connection that Node is just closing, and you see a `502` now and then.

## M2: keys

- The key is random and long, so nobody can try all of them. This is why a fast hash is enough. A password is short and chosen by a person.
- Base64url contains `_` and `-`. This makes splitting at `_` and copying by double click harder. Use only letters and digits.
- `crypto.timingSafeEqual` throws if the lengths differ. Two SHA-256 hashes always have the same length.
- "At most 20" is a check over several rows. Lock the row of the account first.
- `UPDATE … SET last_used_at = now() WHERE id = $1 AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')` writes at most once a minute.

## M3: scans and pages

- Lock with `SELECT … WHERE tracking_number = ANY($1) ORDER BY id FOR UPDATE`. The order prevents deadlocks.
- The ID of an event must be created *after* the lock. In one statement with a default value this happens by itself, if the lock was an earlier statement.
- `INSERT … ON CONFLICT (scan_id) DO NOTHING RETURNING id` shows you what was new. The same `scan_id` can also appear twice in one request.
- PostgreSQL stores microseconds, a JavaScript `Date` only milliseconds. A cursor from a `Date` skips or repeats rows. Take the value as text, or round when you store it.
- The comparison of pairs `(a, b) < (x, y)` uses an index on `(a, b)`. The long form with `OR` often does not.
- An index for a filter starts with the filter columns, and then come the columns of the sort order.
- `bigint` arrives as a string in most drivers. This is good. Leave it that way, because an ID in the API is a string anyway.

## M4: versions

- A new value in an enum is a breaking change for clients with a complete `switch`. This is why `returned` becomes `PROBLEM` in v1.
- `Deprecation` is `@` and seconds, `Sunset` is an HTTP date. `new Date(…).toUTCString()` has the right format.
- Set the headers in a middleware before the routes. Then errors have them as well.
- Tools such as `oasdiff` find breaking changes between two OpenAPI files.

## M5: rate limits

- You do not need a process that fills the buckets. When a request comes, calculate how many tokens have been added since the last one.
- Lua converts numbers to integers when it returns them to Redis. Return fractions as text.
- `Retry-After` is in whole seconds. Round up, or the client comes back too early.
- A request that is refused takes no token.
- A limit for each key means that 20 keys give 20 times the limit. Is this what you want? Write down your answer.

## M6: streams

- Call `res.flushHeaders()`, or the browser waits for the first event.
- `X-Accel-Buffering: no` tells nginx not to collect. A compression middleware collects as well, so leave streams out.
- Create the text of an event once, and write it to all streams.
- For each stream, remember the last ID that you have sent. Then a doubled "news" message sends nothing twice.
- While you still read the history, news may arrive. Do not write it directly. Set a flag, and look again when you have finished.
- `res.write()` returns `false` if the client reads too slowly. Do not collect for ever. End the stream, and the browser will come back.
- prom-client's event-loop lag starts again after each scrape. If two programs scrape, each one sees only a part. It also contains the measuring step of 10 ms.

## M7: webhooks

- **IP addresses in the URL never reach your `lookup`.** Node skips DNS for them, so check them separately. `new URL()` already turns `127.1`, `2130706433` and `0x7f000001` into `127.0.0.1`.
- `lookup` may be called with `all: true`. Then the callback needs a list. Check every address in it.
- IPv6 hosts have brackets in `URL.hostname`. Remove them first. `::ffff:127.0.0.1` is `127.0.0.1` in disguise.
- If you ask DNS first and then connect by name, the second answer can be another one. Only a check in the connection itself closes this gap.
- An `Agent` of `undici` has `connections` (per host) and `connect.lookup`. It follows no redirects by itself. `body.dump()` throws the answer away.
- Requests wait inside the `Agent` when all connections are busy. This time also counts for your total timeout. So limit the requests per host *before* you start the clock.
- BullMQ's own job IDs may not be whole numbers and may not contain a colon. `delivery-42-round-1` works.
- A `jobId` prevents a second job only as long as the first one exists. So the worker must look into the database first.
- For your schedule, use a custom `backoffStrategy`. To put a job back without counting an attempt, use `job.moveToDelayed(…)` and throw `DelayedError`.
- If a worker is killed, BullMQ gives its jobs to another one after some time (`lockDuration`, `stalledInterval`). Then the shop can get a message twice. This is what "at least once" means.
- `4xx` from the shop is not final. A wrong route after a deployment gives `404` for an hour.
- Sign the exact bytes that you send. Do not call `JSON.stringify` twice.

## M8: operations

- `server.close()` waits for open connections, so an open stream blocks it for ever. End the streams yourself.
- `process.on("SIGTERM")` never runs if `npm` is the first process in the container. Start `node` directly.
- When all streams of one instance end at once, all browsers come back at once. `retry` with a little difference for each stream spreads them.

## Finding a bug

| You see | Look at |
|---------|---------|
| An event is missing in the stream, but not in the list | Registered after reading the history, or the order of IDs and commits |
| The stream arrives in blocks | Buffering in nginx, or compression |
| `ERR_HTTP_HEADERS_SENT` | The error handler answers although a stream has started. Check `res.headersSent` |
| The last item of a page appears again | Milliseconds and microseconds, or a sort order without `id` |
| Status goes back to "in transit" | The time of arrival was used instead of `occurred_at` |
| Twice as many requests pass as allowed | Reading and writing the bucket are two steps, or each instance has its own |
| The shop says that the signature is wrong | Signed another text than sent, or the secret was not decoded from Base64 |
| Deliveries stay `pending` for ever | No job. Does your minute check run? |
| Memory grows with each closed page | A stream is not removed from the map |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
