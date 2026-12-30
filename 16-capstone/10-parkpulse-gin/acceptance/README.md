# ParkPulse — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written in Go.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything, two to three minutes
BASE_URL=http://localhost:8081 npx tsx --test --test-concurrency=1 "16-capstone/10-parkpulse-gin/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8081 npx tsx --test 16-capstone/10-parkpulse-gin/acceptance/ingest.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8081"`.

**`BASE_URL` is one instance, and not the load balancer.** The tests compare metrics before and after, and each instance has its own.

**One file after the other** (`--test-concurrency=1`): `ingest.test.ts` fills the queue on purpose. At the same time, `metrics.test.ts` would measure how slow this is.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M2, M3 | Health, errors, validation, accounts, keys, garages, logs |
| [ingest.test.ts](ingest.test.ts) | M2 | Saved means saved, repeated batches, broken sensors, few transactions, a full queue |
| [partitions.test.ts](partitions.test.ts) | M3 | One partition per day, a week in one batch, midnight, usage per hour |
| [occupancy.test.ts](occupancy.test.ts) | M4 | Late readings, races, silent sensors, waiting for a change, two instances |
| [reservations.test.ts](reservations.test.ts) | M5 | 50 drivers for 3 spots, double clicks, exact end, arrival, cancelling |
| [cancellation.test.ts](cancellation.test.ts) | M6 | Clients that leave, a locked table |
| [metrics.test.ts](metrics.test.ts) | M7 | Names, buckets, labels, no profiler in public, 2,000 readings per second |
| [shutdown.test.ts](shutdown.test.ts) | M8 | The commit, the image, stopping under load, a warm start |

`foundation.test.ts` has tests from three milestones, and each one is named after the milestone from which it can pass. Run some of them with `--test-name-pattern "M1"`.

## Your operator key

The tests send `only-for-acceptance-tests`, unless you set `OPERATOR_KEY`. For this key, your *test* service needs:

```text
OPERATOR_KEY_SHA256=77b235cabd886ab97aa904950335ccf807b2d294c7d2365e933be4fc23ce9524
```

Everybody can read this key here. Never use it anywhere else.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `OPERATOR_KEY` | `only-for-acceptance-tests` | everything |
| `HOLD_SECONDS`, `SENSOR_SILENT_SECONDS`, `REQUEST_TIMEOUT_MS`, `SHUTDOWN_DELAY_MS`, `RETENTION_DAYS` | the values for tests from the [README](../README.md#18-set-up) | The same values as for the service |
| `SMOKE_P95_MS` | `250` | metrics. Raise it only for a slow machine, and write down why |
| `METRICS_URL` | `BASE_URL/metrics` | Only if your metrics have a port of their own |
| `SECOND_URL` | not set | occupancy: the other instance, for example `http://localhost:8082` |
| `ADMIN_URL` | not set | metrics: the port for `pprof`, for example `http://localhost:9100` |
| `IMAGE` | not set | shutdown: the name of your image, for example `parkpulse:latest` |
| `LOGS_CMD` | not set | Keys in logs, for example `docker compose -f ../parkpulse/compose.yaml logs --since 1m api1` |
| `APP_START_CMD` | not set | Configuration check, for example `../parkpulse/bin/parkpulse serve` |
| `DB_LOCK_CMD` | not set | cancellation: locks your table of readings for about 12 seconds, see below |
| `API_STOP_CMD` | not set | shutdown: for example `docker compose -f ../parkpulse/compose.yaml stop -t 30 api1` |
| `API_START_CMD` | not set | shutdown: for example `docker compose -f ../parkpulse/compose.yaml up -d api1` |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

Run the tests with commands on their own, because they stop something that the other files need:

```bash
export API_STOP_CMD="docker compose -f ../parkpulse/compose.yaml stop -t 30 api1"
export API_START_CMD="docker compose -f ../parkpulse/compose.yaml up -d api1"
BASE_URL=http://localhost:8081 npx tsx --test 16-capstone/10-parkpulse-gin/acceptance/shutdown.test.ts
```

### A database that hangs

The tests do not know the names of your tables. So you write the command. Put this into a file such as `lock-readings.sql` in your repository:

```sql
BEGIN;
LOCK TABLE readings IN ACCESS EXCLUSIVE MODE;
SELECT pg_sleep(12);
COMMIT;
```

```bash
export DB_LOCK_CMD="docker compose -f ../parkpulse/compose.yaml exec -T db psql -U parkpulse -d parkpulse -v ON_ERROR_STOP=1 -f /sql/lock-readings.sql"
npx tsx --test --test-name-pattern "slow database" 16-capstone/10-parkpulse-gin/acceptance/cancellation.test.ts
```

The file must be visible inside of the container, here as `/sql`. While the lock is there, nobody can save readings. So send nothing else in this time.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| Memory during an overload | k6 with 25,000 readings per second, and `docker stats` |
| A crash between "saved in memory" and "committed" | `docker kill` during a load, then send all batches with `200` again |
| Dropping old partitions | Your own test with a fake clock |
| How many partitions a query touches | `EXPLAIN`, in `docs/explain/` |
| Queries that end in PostgreSQL, too | `pg_stat_activity` while clients leave |
| A cut `LISTEN` connection | `pg_terminate_backend`, and then a new reading |
| Holds that end without the job | Switch the job off, and run `reservations.test.ts` |
| The quality of the dashboard and the alerts | A friend who does not know the code |
| A deployment without failed requests | k6 through the load balancer during a rolling restart |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own drivers and garages, so you can run the suite again and again against the same database. It leaves data behind: some ten thousand readings for each run.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
