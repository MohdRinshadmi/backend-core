# ParcelTrack — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written in TypeScript.

## Run them

Start your service and create an operator key, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything
BASE_URL=http://localhost:8080 OPERATOR_API_KEY=ptk_… npx tsx --test "16-capstone/04-parceltrack-express/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8080 OPERATOR_API_KEY=ptk_… npx tsx --test 16-capstone/04-parceltrack-express/acceptance/shipments.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

When you have two instances (from M5 on), `BASE_URL` and `BASE_URL_2` point directly to one of them each, and not to nginx. Otherwise the tests for metrics and for two instances mean nothing.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M2, M3, M8 | Health, errors, body size, configuration, logs, metrics |
| [api-keys.test.ts](api-keys.test.ts) | M2, one test M7 | Keys, expiry, rotation, revoking, scopes of every route |
| [shipments.test.ts](shipments.test.ts) | M3 | Parcels, late and repeated scans, pages during writes, public page |
| [versioning.test.ts](versioning.test.ts) | M4 | Old shape, old names, headers about the end of v1 |
| [rate-limit.test.ts](rate-limit.test.ts) | M5 | Burst, refill, headers, several keys, two instances |
| [sse.test.ts](sse.test.ts) | M6, M8 | History, continuing, no gaps, end of the stream, restart, 2,000 streams |
| [webhooks.test.ts](webhooks.test.ts) | M7 | Signatures, retries, dead letters, replay, slow shops, a killed worker |
| [ssrf.test.ts](ssrf.test.ts) | M7 | Forbidden addresses, redirects, large answers |

In files with several milestones, each test is named after the milestone from which it can pass. Run one with `--test-name-pattern "M2"`, or leave one out with `--test-skip-pattern "M8"`.

[helpers.ts](helpers.ts) creates merchants through the API and plays the shop's web server.

## The shop's web server

The tests play the shop themselves, on ports 18101 to 18104. These addresses are private, so your service must know the exceptions:

| Your service runs | `WEBHOOK_PRIVATE_ALLOWLIST` (service) | `RECEIVER_HOST` (tests) |
|---|---|---|
| On your machine | `127.0.0.1:18101,127.0.0.1:18102,127.0.0.1:18103,127.0.0.1:18104` | not needed |
| In Docker | the same with `host.docker.internal` | `host.docker.internal` |

On Linux, a container knows this name only with `extra_hosts: ["host.docker.internal:host-gateway"]` in Compose.

With `RECEIVER_HOST` set to another host, the pretend shop listens on all network interfaces while the tests run. **Every other private address must stay forbidden.** The tests check this, too.

## Start your service like this

Use the values from the last column of the [variable table](../README.md#18-set-up). The worker must be running from M7 on, with one process. Two workers may open twice as many connections, and one test counts them.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `OPERATOR_API_KEY` | none, **required** | everything from M2 on. A key with `merchants:write`, `scans:write` and `keys:manage` |
| `BASE_URL_2` | not set | Tests with two instances |
| `RECEIVER_HOST` | `127.0.0.1` | webhooks, SSRF, see above |
| `WEBHOOK_RETRY_DELAYS_MS`, `WEBHOOK_TIMEOUT_MS` | `200,400,800` and `1000` | The same values as for the service |
| `WEBHOOK_RECEIVER_PORT`, `SSRF_RECEIVER_PORT`, `SCOPE_RECEIVER_PORT`, `SLOW_RECEIVER_PORT` | `18101` to `18104` | Only if a port is taken. Change the allowlist as well |
| `WEBHOOK_SECRET_OVERLAP_SECONDS`, `SSE_HEARTBEAT_SECONDS` | `3` and `1` | The same values as for the service |
| `METRICS_URL` | `BASE_URL/metrics` | foundation, SSE |
| `LOGS_CMD` | not set | Keys in logs, for example `docker compose -f ../parceltrack/compose.yaml logs --since 1m api1` |
| `APP_START_CMD` | not set | Configuration check, for example `node ../parceltrack/dist/server.js` |
| `SEEDED`, `SEED_API_KEY` | not set | `true`, and a key of the seeded merchant, for pages in 1,000,000 events |
| `SSE_LOAD` | not set | `true` opens 2,000 streams. Your system must allow so many open files (`ulimit -n`) |
| `API_RESTART_CMD` | not set | Restart during a stream, for example `docker compose -f ../parceltrack/compose.yaml restart api1` |
| `WORKER_KILL_CMD` | not set | Kills the worker and starts it again, for example `docker compose -f ../parceltrack/compose.yaml kill worker && docker compose -f ../parceltrack/compose.yaml up -d worker` |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

**The seed script** must give its merchant the highest limit (1,000 per second), because the test reads 300 pages without a pause. Run the tests that restart or kill something, and the one with 2,000 streams, on their own. They would disturb the others.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| Keys are stored as hashes, webhook secrets are encrypted | Look into the tables with `psql` |
| DNS that changes its answer | A unit test of your HTTP client with your own `lookup` |
| Behaviour without Redis | `docker compose stop redis`, then report scans, then start it again |
| `410` after the end of v1 | Start with `V1_SUNSET_AT` in the past |
| `503` when too many streams are open | Start with `SSE_MAX_STREAMS=2` and open three with `curl -N` |
| The real retry schedule lasts long enough | Add up `WEBHOOK_RETRY_DELAYS_MS` in a unit test |
| Release notes from commits | Your CI |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own merchants and parcels, so you can run the suite again and again against the same database. It leaves data behind, so do not run it against anything real.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
