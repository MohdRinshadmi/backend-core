# DocDrop — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written in TypeScript.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/05-docdrop-express/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/05-docdrop-express/acceptance/quotas.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

When you have two instances (from M3 on), `BASE_URL` and `BASE_URL_2` point directly to one of them each, and not to nginx. Otherwise the tests for metrics and for two instances mean nothing.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M5, M6, M8 | Health, errors, accounts, folders, moving, logs, metrics |
| [direct-uploads.test.ts](direct-uploads.test.ts) | M2, one test M3 | Parts in any order, missing parts, signed sizes, cancelling |
| [resumable.test.ts](resumable.test.ts) | M3, M8 | tus, broken and silent connections, two instances, restart, 1 GiB |
| [quotas.test.ts](quotas.test.ts) | M4, one test M6 | Parallel uploads, freeing exactly once, end of forgotten uploads |
| [downloads.test.ts](downloads.test.ts) | M5 | Headers, ranges, continuing, own origin, clients that leave, 1 GiB |
| [sharing.test.ts](sharing.test.ts) | M6 | Table of roles, inheritance, moving, links |
| [file-safety.test.ts](file-safety.test.ts) | M7 | Types, pictures, archives, a killed worker, event loop |

In files with several milestones, each test is named after the milestone from which it can pass. Run one with `--test-name-pattern "M4"`, or leave one out with `--test-skip-pattern "M8"`.

Most tests wait for the worker, so it must be running from M2 on. [helpers.ts](helpers.ts) creates people and files through the API, and builds the pictures and archives.

## Start your service like this

Use the values from the last column of the [variable table](../README.md#18-set-up). Your machine must be able to open the addresses that start with `S3_PUBLIC_ENDPOINT` and `DOWNLOAD_BASE_URL`.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `BASE_URL_2` | not set | The test with two instances |
| `UPLOAD_PART_BYTES`, `MAX_FILE_BYTES`, `UPLOAD_TTL_SECONDS`, `UPLOAD_IDLE_SECONDS`, `DOWNLOAD_URL_TTL_SECONDS` | `5242880`, `1073741824`, `20`, `2`, `5` | The same values as for the service |
| `CORS_ORIGIN` | `http://localhost:5173` | resumable. One of your `CORS_ORIGINS` |
| `METRICS_URL` | `BASE_URL/metrics` | foundation, downloads, large files |
| `WORKER_METRICS_URL` | not set | The event loop of the worker. Without it, only the API is measured |
| `LOGS_CMD` | not set | Tokens in logs, for example `docker compose -f ../docdrop/compose.yaml logs --since 1m api1` |
| `APP_START_CMD` | not set | Configuration check, for example `node ../docdrop/dist/server.js` |
| `LARGE` | not set | `true` sends files of 1 GiB, and 8 files of 40 MB at once |
| `API_RESTART_CMD` | not set | Restart during an upload, for example `docker compose -f ../docdrop/compose.yaml restart api1` |
| `WORKER_KILL_CMD` | not set | Kills the worker and starts it again, for example `docker compose -f ../docdrop/compose.yaml kill worker && docker compose -f ../docdrop/compose.yaml up -d worker` |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

Run the tests with `LARGE`, `API_RESTART_CMD` and `WORKER_KILL_CMD` on their own. They would disturb the others, and other tests would falsify the memory values. The files of 1 GiB stay in your storage until you delete the test data.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| A crash between storage and `COMMIT` when finishing | An integration test that stops at this line |
| Objects of deleted files disappear | List the bucket after a while |
| Service without storage or Redis | `docker compose stop seaweedfs`, then open folders and lists |
| `processing_failed` after several attempts | Stop the storage while a file is `processing`, longer than all attempts take |
| A thread that hangs for ever | Add a job with an endless loop to your own tests |
| Limits of the worker's container | `docker inspect`, and try `curl` from inside |
| CORS rule of the bucket | A small page that sends one part with `fetch` |
| Logs of nginx | Look for `/d/` and `/s/` |
| Same duration of a failed login | Measure 100 logins with a known and an unknown email |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own accounts and files, so you can run the suite again and again against the same database. It leaves data behind, so do not run it against anything real.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
