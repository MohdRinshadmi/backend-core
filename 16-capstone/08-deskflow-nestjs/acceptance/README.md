# DeskFlow — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written with NestJS.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything, about three minutes
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/08-deskflow-nestjs/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/08-deskflow-nestjs/acceptance/scim.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

If you have two instances, `BASE_URL` points directly to one of them, and `BASE_URL_2` to the other one. Do not use nginx here. The test that counts SQL queries reads the metrics of one instance.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M2, M9 | Health, back office, errors, validation, idempotency, pages, logs, metrics |
| [tenant-isolation.test.ts](tenant-isolation.test.ts) | M2 | Table of rights, foreign IDs, shared connections, service tokens, the audit of the database |
| [rich-text.test.ts](rich-text.test.ts) | M2 | Sixteen attacks in HTML, and the page for printing |
| [tenant-sso.test.ts](tenant-sso.test.ts) | M3 | Realms for each tenant, shared issuers, wrong tokens, new keys, a login server that is down |
| [scim.test.ts](scim.test.ts) | M4 | Creating, finding, dialects of switching off, returning, duplicates |
| [graphql.test.ts](graphql.test.ts) | M5 | Same data as REST, number of SQL queries, pages, depth, cost, walls |
| [websocket.test.ts](websocket.test.ts) | M6 (needs M4) | Tickets, events, viewers, heartbeats, clients that do not read, two instances |
| [sla.test.ts](sla.test.ts) | M7 (needs M6) | Office hours in three time zones, pauses, missed targets, a Redis that forgot |
| [noisy-neighbour.test.ts](noisy-neighbour.test.ts) | M8 | Limits, imports, and 10,000 waiting tickets next to a small tenant |

In files with several milestones, each test is named after the milestone from which it can pass. Run one with `--test-name-pattern "M1"`, or leave one out with `--test-skip-pattern "M9"`.

Up to M7, a ticket has no `sla`, and the tests accept that.

## Your back office key

The tests send `only-for-acceptance-tests`, unless you set `BACK_OFFICE_KEY`. For this key, your *test* service needs:

```text
BACK_OFFICE_KEY_SHA256=77b235cabd886ab97aa904950335ccf807b2d294c7d2365e933be4fc23ce9524
```

Everybody can read this key here. Never use it anywhere else.

## Your Keycloak

From M2 on, the tests need a Keycloak. They use its admin API, so give them the first admin account of your *development* server.

- They create the realm `deskflow-tests`, with a client and people for each test tenant. It stays, and grows. Delete it when you like, and the next run creates it again.
- The tests for M3 create more realms (`deskflow-idp-…`) and delete them at the end. If you stop a run in the middle, some of them stay.
- The clients can sign people in with a password and a secret that is written in [helpers.ts](helpers.ts). **Never run the tests against a Keycloak that anybody uses.**

The tests give your service issuers such as `http://localhost:8180/realms/deskflow-tests`. If your service runs in a container, it needs `OIDC_REWRITE` to reach them, and `OIDC_ALLOW_HTTP=true`.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `BASE_URL_2` | not set | A second instance: events, tickets and limits that are shared |
| `BACK_OFFICE_KEY` | `only-for-acceptance-tests` | everything |
| `KEYCLOAK_URL` | `http://localhost:8180` | everything from M2 on |
| `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD` | `admin`, `admin` | Creating realms and people |
| `WS_HEARTBEAT_MS` | `1000` | The same value as for the service |
| `METRICS_URL` | `BASE_URL/metrics` | foundation, graphql, noisy-neighbour |
| `LOGS_CMD` | not set | Tokens in logs, for example `docker compose -f ../deskflow/compose.yaml logs --since 1m api1` |
| `APP_START_CMD` | not set | Configuration check, for example `node ../deskflow/dist/main.js` |
| `PSQL_CMD` | not set | Runs SQL from its input with the role of the *service*, for example `docker compose -f ../deskflow/compose.yaml exec -T postgres psql -U deskflow_app -d deskflow -At` |
| `REDIS_FLUSH_CMD` | not set | Empties Redis, for example `docker compose -f ../deskflow/compose.yaml exec -T redis redis-cli FLUSHALL` |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

Run two things on their own, because they disturb the other files:

```bash
# empties Redis, and with it all limits, tickets and alarms
REDIS_FLUSH_CMD="docker compose -f ../deskflow/compose.yaml exec -T redis redis-cli FLUSHALL" \
  npx tsx --test --test-name-pattern "Redis has forgotten" 16-capstone/08-deskflow-nestjs/acceptance/sla.test.ts

# 10,000 tickets. For a fair measurement, nothing else should run
npx tsx --test --test-name-pattern "10,000" 16-capstone/08-deskflow-nestjs/acceptance/noisy-neighbour.test.ts
```

The test with 10,000 tickets fails if your worker is so fast that nobody had to wait. This is a good problem. Give the worker less CPU, and run it again. It also needs at least 50 imported tickets per second.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| A query that forgot the tenant | Delete a condition in your code, and run `tenant-isolation.test.ts` |
| The limit for data that waits for a slow client | Your own test with `bufferedAmount`. From outside, the heartbeat ends the same connection |
| The age limit of a connection | `WS_MAX_AGE_MS=5000`, and wait |
| Sign-in in a browser, and through SAML | Your two realms from M2 and M3 |
| Addresses of issuers in your own network | Your own test with `OIDC_ALLOW_HTTP=false` |
| Office hours in the night when the clocks change | The table in [milestone M7](../milestones.md#m7--clocks-that-know-office-hours), as unit tests |
| Service without Redis | `docker compose stop redis`, then create a ticket |
| Viewers of an instance that died | Kill one instance while two people look at a ticket |
| Log entries about the back office key and roles | Read your log |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml) and [schema.graphql](../schema.graphql). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own tenants, so you can run the suite again and again against the same database. It leaves data behind, in your database and in Keycloak.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
