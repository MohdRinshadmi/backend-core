# SplitEasy — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written in Python.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything
BASE_URL=http://localhost:8000 npx tsx --test "16-capstone/03-spliteasy-fastapi/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8000 npx tsx --test 16-capstone/03-spliteasy-fastapi/acceptance/webhooks.test.ts
```

In PowerShell, set the variable first: `$env:BASE_URL = "http://localhost:8000"`.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M9 | Health, errors, accounts, logging, configuration, metrics |
| [groups-access.test.ts](groups-access.test.ts) | M1, M2, M4, M6, M7 | Invitations, leaving, every route for strangers |
| [ledger.test.ts](ledger.test.ts) | M2, M3, one test M4 | Rounding, balanced entries, parallel expenses, voiding, suggested transfers |
| [settlements.test.ts](settlements.test.ts) | M4 | Cash, idempotency, a provider that fails |
| [webhooks.test.ts](webhooks.test.ts) | M5 | Signatures, repeated, disordered, early and lost events |
| [audit-log.test.ts](audit-log.test.ts) | M6 | The hash chain, also with parallel changes |
| [exports.test.ts](exports.test.ts) | M7 | CSV, signed links, progress, a killed worker |

In files with several milestones, each test is named after the milestone from which it can pass. Run one with `--test-name-pattern "M2"`, or leave one out with `--test-skip-pattern "M4"`.

[helpers.ts](helpers.ts) creates groups through the API and plays the payment provider.

## The payment provider

The tests play FakePay themselves, on port 18100, with the contract in [payment-provider.yaml](../payment-provider.yaml). **Stop your own FakePay** on this port first. `settlements.test.ts` and `webhooks.test.ts` both need the port, so the second one waits until the first is finished.

| Your service runs | `PAYMENT_PROVIDER_URL` (service) | `RECEIVER_HOST` (tests) |
|---|---|---|
| On your machine | `http://127.0.0.1:18100` | not needed |
| In Docker | `http://host.docker.internal:18100` | `host.docker.internal` |

On Linux, a container knows this name only with `extra_hosts: ["host.docker.internal:host-gateway"]` in Compose.

With `RECEIVER_HOST` set to another host, the pretend provider listens on all network interfaces while the tests run.

## Start your service like this

Use the values from the last column of the [variable table](../README.md#18-set-up). These must be the same for the service and the tests. The values here are the defaults of the tests. They are public test values, so never use them anywhere else:

```text
PAYMENT_API_KEY=test-payment-api-key
PAYMENT_WEBHOOK_SECRETS="whsec_c3BsaXRlYXN5LXRlc3Qtc2VjcmV0LW51bWJlci1vbmU= whsec_c3BsaXRlYXN5LXRlc3Qtc2VjcmV0LW51bWJlci10d28="
```

The worker must be running from M5 on.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `RECEIVER_HOST` | `127.0.0.1` | settlements, webhooks, see above |
| `PAYMENT_MOCK_PORT` | `18100` | settlements, webhooks |
| `PAYMENT_API_KEY`, `PAYMENT_WEBHOOK_SECRETS` | see above | settlements, webhooks |
| `RECONCILE_AFTER_SECONDS` | not set | The test for lost events. The same value as for the service, for example `5` |
| `METRICS_URL` | `BASE_URL/metrics` | foundation, exports |
| `LOGS_CMD` | not set | Secrets in logs, for example `docker compose -f ../spliteasy/compose.yaml logs --since 1m api` |
| `APP_START_CMD` | not set | Configuration check, for example `uv run --project ../spliteasy uvicorn spliteasy.main:app` |
| `SEEDED` | not set | `true` when the seed data is loaded |
| `SEED_EMAIL`, `SEED_PASSWORD` | `seed@spliteasy.test`, `seed-password-for-tests` | The large export |
| `WORKER_KILL_CMD` | not set | The crash test. Kills the worker and starts it again, for example `docker compose -f ../spliteasy/compose.yaml kill worker && docker compose -f ../spliteasy/compose.yaml up -d worker` |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

**The seed script** must create the account above. It owns exactly one group in EUR, and this group has 100,000 journal entries.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| The database refuses unbalanced entries | Insert one with `psql` |
| The application's role cannot change the audit log | `UPDATE audit_entries …` with this role |
| Memory of the worker | `docker stats` during the large export |
| The restore | Your CI job from M9 |
| Coverage, mutants, bisect | Your notes from M8 |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own accounts and groups, so you can run the suite again and again against the same database. It leaves data behind, so do not run it against anything real.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
