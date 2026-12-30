# ParcelTrack — Build It Step by Step

> Eight milestones from an empty folder to a public API that strangers can rely on. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--foundation) | Foundation | ●●○○ | 2 days |
| [M2](#m2--api-keys-and-scopes) | API keys and scopes | ●●○○ | 2 days |
| [M3](#m3--parcels-scans-and-pages) | Parcels, scans and pages | ●●●○ | 2–3 days |
| [M4](#m4--two-versions-side-by-side) | Two versions side by side | ●●○○ | 1 day |
| [M5](#m5--rate-limits) | Rate limits | ●●●○ | 1 day |
| [M6](#m6--live-tracking) | Live tracking | ●●●○ | 2 days |
| [M7](#m7--webhooks) | Webhooks | ●●●● | 3–4 days |
| [M8](#m8--operations) | Operations | ●●●○ | 2 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 OPERATOR_API_KEY=ptk_… npx tsx --test 16-capstone/04-parceltrack-express/acceptance/<file>
```

### A folder layout that works

```text
parceltrack/
├── src/
│   ├── app.ts             # builds the Express app: middleware, routes, error handler
│   ├── server.ts          # starts and stops the API
│   ├── worker.ts          # starts and stops the worker
│   ├── config.ts          # the only place that reads process.env
│   ├── http/              # middleware, problem details, cursor, validation
│   ├── keys/  shipments/  scans/  tracking/  webhooks/     # each: routes, service, queries
│   ├── v1/                # translation between the old and the new shape, nothing else
│   └── lib/               # db, redis, logger, safe-fetch
├── migrations/
├── tests/unit/  tests/integration/  tests/api/
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/
├── compose.yaml  nginx.conf  Dockerfile  package.json  package-lock.json  openapi.yaml
```

**Rule of thumb:** routes translate HTTP, services decide, queries talk to the database. A service never sees `req` or `res`.

---

## M1 — Foundation

**Objective:** a service without features that already starts, fails, logs and deploys properly.

**Topics:** [HTTP](../../01-http-fundamentals/01-http/), [Request lifecycle](../../01-http-fundamentals/04-request-lifecycle/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [API tests](../../13-testing/05-api-tests/), [Conventional Commits](../../15-development-workflow/04-commits-and-conventional-commits/), [Git hooks](../../15-development-workflow/07-git-hooks-and-automation/)

### Steps

1. **Create the project.** TypeScript with `strict` and `noUncheckedIndexedAccess`, ES modules, ESLint with type-aware rules, Prettier. Take the TypeScript version from the [baseline](../BASELINE.md#1-versions). Commit `package-lock.json`.
2. **Set up the workflow.** lefthook runs format, lint and gitleaks on the staged files in under 5 s, and commitlint checks the message. CI repeats all of it. Add release-please or semantic-release, so that the version and the release notes come from your commits.
3. **Write `config.ts`** with Zod: every variable from the [README](README.md#18-set-up), with type and range. Parse once at startup. If something is wrong, name *every* problem, print no values, and end the process.
4. **Separate `app.ts` and `server.ts`.** The first builds the app and gets its dependencies as parameters. The second opens the port. So Supertest can test the app without a port.
5. **Write `compose.yaml`** with PostgreSQL and Redis, each with a healthcheck. Migrations run as their own service that ends before the API starts.
6. **Add the middleware in this order,** and write down why: request ID, access log, security headers, body size, key, rate limit, route, error handler. The last three grow later.
7. **Check the body size early.** Look at `Content-Length` before anything else is done. A body without this header is limited while you read it. Read the JSON only *after* the key is checked.
8. **Write one error handler** with four parameters. It knows your own errors, Zod's errors and the errors of `express.json()`. Everything else becomes a `500` without details. Express 5 forwards rejected promises to it, so no route needs `try`.
9. **Fill three gaps of Express.** It answers a wrong method with `404` instead of `405`. It ignores a body with a wrong or missing `Content-Type`, so that your code sees `undefined` instead of an error (`415`). And its own `404` page is HTML.
10. **Write a function that builds routes:** path, method, scope, Zod schemas and handler. It validates path, query and body, refuses unknown fields, and passes typed values to the handler. Do not write them back to `req.query`, because Express 5 does not allow it.
11. **Add `/healthz`, `/readyz` and `/version`.** `/readyz` checks only PostgreSQL. Write an ADR: what happens to scans if a Redis failure makes *both* APIs unready?
12. **Log with pino:** one JSON line per request, with ID, route, status and duration. Use the route's pattern, not the URL.
13. **Build the CI:** format, lint, types, tests with PostgreSQL and Redis, `npm audit`, image build, OpenAPI lint.

**Expected behaviour:** a request with 2 MB and without a key gets `413`, and its request ID is in the log.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone
- [ ] Each middleware has its own unit test
- [ ] A commit with the message "stuff" is refused, on your machine and in CI
- [ ] `foundation.test.ts` passes with `--test-name-pattern "M1"`

---

## M2 — API keys and scopes

**Objective:** programs can sign in, and a lost key is a small problem.

**Topics:** [API keys](../../02-authentication-authorization/10-service-authentication/), [Access control models](../../02-authentication-authorization/11-access-control-models/), [Secrets](../../08-security/11-secrets/)

### Steps

1. **Design the key:** `ptk_<public part>_<secret part>`. The public part finds the row. The secret part has 32 random bytes, written only with letters and digits. The prefix lets GitHub and gitleaks recognise a leaked key.
2. **Store a SHA-256 hash** of the secret part. Write an ADR: why is this enough here, although passwords need Argon2id?
3. **Write the middleware.** Read the header, split the key, find the row, compare the hashes in constant time, then check expiry and revocation. All failures give the same `401`. Read the database each time. One lookup by a unique index is fast, and a revoked key stops at once.
4. **Create the operator's key** with a command, for example `npm run create-operator-key`. It prints the key once.
5. **Add merchants.** The operator creates them, and gets the first key back.
6. **Add scopes** to your route function from M1. A route without a scope must not compile, or must say explicitly that it needs none.
7. **Add creating, listing and revoking.** Check two rules: nobody gives away a scope that they do not have, and an account has at most 20 valid keys, also with parallel requests.
8. **Add rotation:** a new key, and an expiry for the old one. It may only become shorter.
9. **Update `last_used_at`** at most once a minute per key. Otherwise every read request writes to the database.
10. **Test that no key is logged.** Search in your logs for the secret part.

**Expected behaviour:** you rotate a key while a loop sends requests, change the key in the loop, and see no `401`.

**Done when**

- [ ] The database contains no key, and you checked it with `psql`
- [ ] The list of keys is good enough to find one that nobody has used for months
- [ ] `api-keys.test.ts` and `foundation.test.ts` pass with `--test-name-pattern "M2"`

---

## M3 — Parcels, scans and pages

**Objective:** the history is right, although it arrives in the wrong order.

**Topics:** [Pagination](../../03-api-development/03-pagination-and-filtering/), [Indexing](../../04-databases/03-indexing/), [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Injection](../../08-security/02-injection/), [Idempotency](../../01-http-fundamentals/16-idempotency/)

### Steps

1. **Create the tables** from the [data model](README.md#11-data-model). Every table with merchant data has an `account_id`.
2. **Add `POST /v2/shipments`.** The number is random and unique, the public token has at least 16 random bytes. Store the parcel, the event `created` and the idempotency key in one transaction.
3. **Write the rule for the status as a pure function:** current status with its time, and new scan. Test it with a table: earlier, later, same time.
4. **Add `POST /v2/scans`.** In one transaction: lock the parcels, always in the same order, then insert the events, then update the status. A known `scan_id` gives `duplicate`.
5. **Understand why you lock.** Two transactions get the IDs 7 and 8, and 8 commits first. A client that has just read "everything up to 8" never sees 7. With the lock, this cannot happen within one parcel. Write it down, because M6 depends on it.
6. **Write the cursor:** the values of the last row, the sort order and the filters, signed with HMAC. The query says `WHERE (created_at, id) < ($1, $2) ORDER BY … LIMIT n + 1`. The extra row tells you whether there is a next page.
7. **Allow only listed filters and sort orders.** Map each allowed name to a column in your code. A name from the URL never becomes SQL.
8. **Write the seed script:** 200,000 parcels and 1,000,000 events for one merchant, in a few minutes, with a fixed random seed.
9. **Create the indexes** and save `EXPLAIN (ANALYZE, BUFFERS)` before and after in `docs/explain/`. Also compare with `OFFSET 900000`, so that you have seen it once.
10. **Add the public page** `GET /track/{token}`. Choose the public fields by name. Never remove private ones from the full object, because the next new field would be public.
11. **Set CORS on purpose:** `*` for `/track`, nothing for the rest.

**Expected behaviour:** "delivered" arrives before "picked up", and the parcel stays delivered.

**Done when**

- [ ] The plan of each list query uses an index and reads about as many rows as it returns
- [ ] Two parallel batches with the same parcels in opposite order both succeed
- [ ] `shipments.test.ts` passes, with `SEEDED=true` too, and `foundation.test.ts` with `--test-name-pattern "M3"`

---

## M4 — Two versions side by side

**Objective:** change the API without breaking anybody.

**Topics:** [Versioning](../../03-api-development/04-versioning-and-evolution/), [Response headers](../../01-http-fundamentals/07-response-headers/)

### Steps

1. **Sort changes into two lists:** what a client survives (a new optional field) and what breaks it (a new name, a new required field, a new value in an enum). Find the examples between v1 and v2 in [openapi.yaml](openapi.yaml).
2. **Write `v1/` as a translation:** two pure functions for each shape, old to new and new to old. They call the same services as v2. There is no second business logic and no second table.
3. **Translate the filters, too.** `PROBLEM` in v1 is two states in v2.
4. **Fix the shape with tests.** Save one response of each v1 endpoint as a file. If a change in v2 modifies it, the test fails.
5. **Add the headers** `Deprecation`, `Sunset` and `Link` to each v1 response, also to errors.
6. **Turn v1 off after the date.** It answers `410` with a link to the guide. Try it with a date in the past.
7. **Find out who still uses it.** Write version and account ID into the log, and write the query that lists the shops with v1 requests in the last 7 days. You need this list before you turn anything off.
8. **Write the migration guide** for the shops: one page, a table with old and new, one example.

**Expected behaviour:** you add a field to v2, and no v1 test changes.

**Done when**

- [ ] `v1/` contains no SQL
- [ ] CI compares `openapi.yaml` with the version on `main`, and reports breaking changes
- [ ] ADR written: version in the path, against a header
- [ ] `versioning.test.ts` passes

---

## M5 — Rate limits

**Objective:** one shop's mistake stays that shop's problem.

**Topics:** [Rate limiting](../../07-performance-scalability/08-rate-limiting/), [Redis](../../05-caching/03-redis/)

### Steps

1. **Write the token bucket as a pure function:** tokens, last time, now and limit go in. Tokens, the decision and the waiting time come out. Test it without Redis.
2. **Move it into a Lua script,** so that reading and writing is one step. Take the time from Redis, not from the API servers, because their clocks differ.
3. **Let unused buckets expire.** After the time that filling takes, a missing bucket and a full one are the same.
4. **Add the middleware** after the key check and before everything else. Send the `RateLimit-*` headers with each answer, and `Retry-After` with `429`.
5. **Decide what happens without Redis.** Give the call a timeout of about 50 ms, let the request pass, and count it in a metric. Write an ADR: why open here, and where would you decide differently?
6. **Start a second API** and nginx in Compose. Check that both share the bucket.
7. **Load it.** Let one key send far too much with k6, and measure the latency of another one at the same time.

**Expected behaviour:** `docker compose stop redis`, and requests still work, a little slower at most.

**Done when**

- [ ] 80 parallel requests over two instances pass exactly as often as over one
- [ ] Key check and limit together take less than 5 ms at p95
- [ ] `rate-limit.test.ts` passes, with `BASE_URL_2` too

---

## M6 — Live tracking

**Objective:** the page is right, also after the tunnel.

**Topics:** [Server-Sent Events](../../03-api-development/09-server-sent-events/), [Request headers](../../01-http-fundamentals/06-request-headers/), [Event loop](../../07-performance-scalability/02-event-loop/), [Load balancing](../../07-performance-scalability/06-load-balancing/)

### Steps

1. **Send the history as a stream** and close it. Look at the format with `curl -N`.
2. **Use the event's ID as `id`.** With `Last-Event-ID`, send only `id > last`. Your table is the buffer, so there is no time limit.
3. **Add live events within one process** first: a map from parcel to open streams.
4. **Close the gap between history and live.** Register the stream *first*, then read the history, then go on from the last ID that you have sent. In the opposite order, an event in between is lost.
5. **Add the second instance.** After the commit, publish only "parcel 7 has news" in Redis. Each instance has *one* subscription. It then reads the new events from PostgreSQL, once for all streams of this parcel. So the order does not depend on Redis.
6. **Repair lost news.** Redis forgets a message if nobody listens. Check all watched parcels every 15 s with one query.
7. **Send a comment as a sign of life,** with one timer for all streams.
8. **Clean up** when the browser leaves, and count open streams in the metric `sse_connections`.
9. **End the stream** after `delivered` or `returned`. When the browser comes back with the last ID, answer `204`. Without this, it would reconnect for ever.
10. **Protect yourself:** a maximum number of streams per process (`503`), and an end for a client that does not read. Look at what `res.write()` returns.
11. **Configure nginx** for streams: no buffering, long timeouts, `least_conn`.

**Expected behaviour:** open the stream, switch off your Wi-Fi, report two scans from another computer, switch it on. Both appear once.

**Done when**

- [ ] 1,000 streams on one parcel cause one query per event, not 1,000
- [ ] 2,000 open streams keep the event-loop lag under 50 ms (`SSE_LOAD=true`)
- [ ] `sse.test.ts` passes, except the tests marked M8, and with `BASE_URL_2` too

---

## M7 — Webhooks

**Objective:** each message arrives, although the other side is unreliable, and perhaps hostile.

**Topics:** [Webhooks](../../03-api-development/10-webhooks/), [BullMQ](../../09-background-processing/03-bullmq/), [Dead letters](../../09-background-processing/04-retries-and-dead-letters/), [SSRF](../../08-security/07-ssrf/), [Keep-alive](../../01-http-fundamentals/12-keep-alive/), [Outbox](../../06-backend-architecture/08-outbox-and-idempotent-consumers/)

### Steps

1. **Write the safe HTTP client first,** in its own file with its own tests. It checks the address in three places: in the URL if it is an IP address, after DNS in the `lookup` of the connection, and never again elsewhere because it follows no redirects.
2. **Block all special ranges,** not a few that you remember: private, loopback, link-local, multicast, IPv4 inside IPv6. Use a library such as `ipaddr.js`, and allow only `unicast`.
3. **Limit everything:** 3 s to connect, 10 s in total, and at most a few KB of the answer. Reuse connections, at most 10 per host.
4. **Add endpoints.** The secret is shown once. Encrypt it with AES-256-GCM, because you need it again. Write an ADR about the difference to API keys.
5. **Create the deliveries in the transaction of the scan,** one for each enabled endpoint that wants this type. Store the complete body, so that each attempt sends the same bytes.
6. **Fill the queue after the commit.** Add a BullMQ job with an ID made from the delivery. Every minute, look for deliveries that should have been sent long ago and have no job. This repairs a crash between commit and `add`, and an empty Redis.
7. **Write the worker:** load the delivery, stop if it is not `pending`, sign with the current time, send, store the attempt. The signature is new for each attempt, the `webhook-id` is not.
8. **Add the retry schedule** from the configuration, each pause up to 20% longer by chance. Calculate: does it outlast a server that is down for one hour?
9. **Finish the state machine:** `delivered`, `dead`, `410` disables the endpoint, replay starts a new round.
10. **Protect the others.** One host gets at most 10 requests at the same time. If it has no free place, put the job back for a moment and do not count this as an attempt. Without this, one hanging server occupies your whole worker.
11. **Rotate secrets:** for a day, send two signatures separated by a space.
12. **Attack yourself.** Try all addresses from `ssrf.test.ts`. Then use a name whose DNS answer changes from public to private.

**Expected behaviour:** stop your test receiver for a while, report 20 scans, and start it again. All 20 arrive.

**Done when**

- [ ] You ran `docker kill` on the worker during a delivery, and `FLUSHALL` in Redis, and nothing was lost
- [ ] Your check of the address happens on the connection, not before it. You can explain the difference
- [ ] ADR written: at-least-once, and what the shop has to do
- [ ] `webhooks.test.ts` and `ssrf.test.ts` pass, and `api-keys.test.ts` completely

---

## M8 — Operations

**Objective:** deploy at noon, and nobody notices.

**Topics:** [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [Dashboards](../../12-monitoring/06-dashboards/), [Operating workers](../../09-background-processing/09-operating-workers/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/)

### Steps

1. **Add metrics:** requests by route, `429` by reason, open streams, event-loop lag, attempts by result, deliveries that became dead, and the *age of the oldest pending delivery*. An account ID is not a label. There are too many.
2. **Shut down the API in the right order:** `/readyz` gives `503`, wait a few seconds for nginx, stop taking connections, end the streams, finish the requests, then close PostgreSQL and Redis. All of it within 25 s.
3. **Shut down the worker:** take no new jobs, finish the current ones.
4. **Watch a restart.** Restart one instance while a stream is open and k6 is running. There should be no error, and the stream should continue on the other one.
5. **Build a small image** with a non-root user, and without development dependencies.
6. **Measure the targets** and save the results in `docs/perf/`.
7. **Build the dashboard** and three alerts: errors, old pending deliveries, and Redis not reachable.
8. **Write the threat model** and the runbook: "a shop says that messages are missing", "a key has leaked", "the queue grows".

**Expected behaviour:** `docker compose restart api1` during a load test, and k6 reports zero failed requests.

**Done when**

- [ ] The whole acceptance suite passes, with `BASE_URL_2`, `API_RESTART_CMD`, `WORKER_KILL_CMD` and `SSE_LOAD`
- [ ] A stranger can use your API with only `openapi.yaml` and your migration guide
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
