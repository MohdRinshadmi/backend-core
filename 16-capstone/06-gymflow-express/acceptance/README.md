# GymFlow — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written in TypeScript.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything
BASE_URL=http://localhost:8080 OPERATOR_API_KEY=… npx tsx --test "16-capstone/06-gymflow-express/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/06-gymflow-express/acceptance/waitlist.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

When you have two instances, `BASE_URL` and `BASE_URL_2` point directly to one of them each, and not to nginx.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M2, M9 | Health, errors, gyms, separated gyms, logs, metrics |
| [sessions-csrf.test.ts](sessions-csrf.test.ts) | M1, one test M9 | Cookie, new IDs, both time limits, foreign websites, login page |
| [mfa.test.ts](mfa.test.ts) | M2 | Enrolling, codes that work once, recovery codes, the lock |
| [subscriptions.test.ts](subscriptions.test.ts) | M3, M4 | Billing dates, double clicks, refused cards, lost answers |
| [payment-webhooks.test.ts](payment-webhooks.test.ts) | M4 | Signatures, repeated, early, contradicting and lost events |
| [billing-cron.test.ts](billing-cron.test.ts) | M5, one test M6 | Renewals, catching up, failed cards, undecided payments |
| [waitlist.test.ts](waitlist.test.ts) | M6 | Races for places, fair order, larger rooms |
| [check-in.test.ts](check-in.test.ts) | M7 | Codes that work once, repeated requests, device keys |
| [feature-flags.test.ts](feature-flags.test.ts) | M8 | Percentages, gyms, kill switch, offered places |

In files with several milestones, each test is named after the milestone from which it can pass. Run one with `--test-name-pattern "M4"`, or leave one out with `--test-skip-pattern "M9"`.

[helpers.ts](helpers.ts) contains a small browser with a cookie, an authenticator app, and the payment provider. Members in the tests for classes and doors have passes, so these tests need no payments.

## Start your service like this

Use the values from the last column of the [variable table](../README.md#18-set-up), and from M5 on three workers: `docker compose up --wait --scale worker=3`.

### The payment provider

The tests play FakePay on port 18106. They compare the key and sign their events, so your service needs the same values:

```text
PAYMENT_API_KEY=test-payment-api-key
PAYMENT_WEBHOOK_SECRETS=whsec_Z3ltZmxvdy10ZXN0LXNlY3JldC1udW1iZXItb25l whsec_Z3ltZmxvdy10ZXN0LXNlY3JldC1udW1iZXItdHdv
```

These are test values and protect nothing. Never use them anywhere else.

| Your service runs | `PAYMENT_PROVIDER_URL` (service) | `RECEIVER_HOST` (tests) |
|---|---|---|
| On your computer | `http://127.0.0.1:18106` | not needed |
| In Docker | `http://host.docker.internal:18106` | `host.docker.internal` |

On Linux, a container knows this name only with `extra_hosts: ["host.docker.internal:host-gateway"]` in Compose. Stop your own fake provider first if it uses the same port.

Only `subscriptions`, `payment-webhooks` and `billing-cron` use the port. If you start all files together, they wait for each other, so a complete run takes several minutes.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `BASE_URL_2` | not set | Logout, doors and flags on a second instance |
| `OPERATOR_API_KEY` | none | feature-flags. From `npm run create-operator-key` |
| `CORS_ORIGIN` | `http://localhost:5173` | sessions-csrf. One of your `CORS_ORIGINS` |
| `PAYMENT_API_KEY`, `PAYMENT_WEBHOOK_SECRETS` | the values above | The same values as for the service |
| `PAYMENT_MOCK_PORT` | `18106` | Another port for the provider |
| `RECEIVER_HOST` | `127.0.0.1` | Your service in Docker, see above |
| `BILLING_DAY_SECONDS`, `DUNNING_DELAYS_SECONDS`, `RECONCILE_AFTER_SECONDS` | `5`, `2,2`, `3` | The same values as for the service |
| `MFA_LOCK_SECONDS`, `OFFER_TTL_SECONDS`, `CHECK_IN_CODE_TTL_SECONDS`, `CHECK_IN_COOLDOWN_SECONDS` | `3` each | The same values as for the service |
| `METRICS_URL` | `BASE_URL/metrics` | foundation |
| `LOGS_CMD` | not set | Secrets in logs, for example `docker compose -f ../gymflow/compose.yaml logs --since 1m api1` |
| `APP_START_CMD` | not set | Configuration check, for example `node ../gymflow/dist/server.js` |
| `API_RESTART_CMD` | not set | A session survives a restart, for example `docker compose -f ../gymflow/compose.yaml restart api1` |
| `WORKERS_STOP_CMD`, `WORKERS_START_CMD` | not set | Catching up, for example `docker compose -f ../gymflow/compose.yaml stop worker` and `… start worker` |
| `SESSION_TEST`, `SESSION_IDLE_SECONDS`, `SESSION_ABSOLUTE_SECONDS` | not set | The end of sessions, see below |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

### The test for the end of sessions

It needs sessions that are too short for all other tests. Start your service with `SESSION_IDLE_SECONDS=3` and `SESSION_ABSOLUTE_SECONDS=8`, and run only this test:

```bash
SESSION_TEST=true SESSION_IDLE_SECONDS=3 SESSION_ABSOLUTE_SECONDS=8 \
  npx tsx --test --test-name-pattern "after a pause" 16-capstone/06-gymflow-express/acceptance/sessions-csrf.test.ts
```

Run the tests with `API_RESTART_CMD` and `WORKERS_STOP_CMD` on their own as well, because they stop parts that other files need.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| Months really pass | Your unit test with 14 months and time as a parameter |
| A worker that is killed at a bad moment | An integration test that stops after `COMMIT` and before the call |
| TOTP secrets are encrypted, keys and recovery codes are hashes | Look into a dump of the database |
| Flags without a flag store | Rename the table, restart, and read `/me/flags` |
| Service without the provider | Stop it, then use everything else |
| Old flags are reported | Create a `release` flag whose date is over, directly in the database, and look at your metric |
| Small steps to `main` | The history of your repository |
| The browser agrees | Open `/login`, and your attack page from M1 |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own gyms and people, so you can run the suite again and again against the same database. Subscriptions of earlier runs end by themselves, because the provider of the next run does not know their cards. The tests leave data behind, so do not run them against anything real.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
