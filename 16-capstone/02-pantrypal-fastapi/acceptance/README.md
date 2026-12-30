# PantryPal — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written in Python.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything
BASE_URL=http://localhost:8000 npx tsx --test "16-capstone/02-pantrypal-fastapi/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8000 npx tsx --test 16-capstone/02-pantrypal-fastapi/acceptance/uploads.test.ts
```

In PowerShell, set the variable first: `$env:BASE_URL = "http://localhost:8000"`.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M8 | Health, errors, accounts, logging, configuration, metrics. Add `--test-name-pattern "M1"` for one milestone |
| [recipes.test.ts](recipes.test.ts) | M1 | `PUT`, `PATCH`, `If-Match`, access, lists, grocery list |
| [uploads.test.ts](uploads.test.ts) | M2 | Types, sizes, bombs, file names, limits |
| [image-pipeline.test.ts](image-pipeline.test.ts) | M3 | Variants, orientation, metadata, broken files, CDN |
| [search.test.ts](search.test.ts) | M4 | Ranking, accents, typing errors, private words, strange input |
| [caching.test.ts](caching.test.ts) | M5 | Hits, 500 requests at once, invalidation, the race |
| [http-caching.test.ts](http-caching.test.ts) | M6 | `304`, `Cache-Control`, compression |
| [import-ssrf.test.ts](import-ssrf.test.ts) | M7 | Import, forbidden addresses, redirects, slow pages |

[helpers.ts](helpers.ts) creates accounts and recipes through the API, and generates the test pictures.

The files run in parallel and share your service. `caching.test.ts` allows for that. For the exact number of database loads, run it alone.

## Start your service like this

Use the values from the last column of the [variable table](../README.md#18-set-up). Three things matter most:

- The image worker and nginx are running from M3 on.
- Your machine can open the URLs that start with `IMAGE_BASE_URL`.
- The import may reach the web server of the test, and no other private address:

| Your service runs | `IMPORT_PRIVATE_ALLOWLIST` (service) | `RECEIVER_HOST` (tests) |
|---|---|---|
| On your machine | `127.0.0.1:18099` | not needed |
| In Docker | `host.docker.internal:18099` | `host.docker.internal` |

On Linux, a container knows this name only with `extra_hosts: ["host.docker.internal:host-gateway"]` in Compose.

With `RECEIVER_HOST` set to another host, the test's web servers listen on all network interfaces while the tests run.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `RECEIVER_HOST` | `127.0.0.1` | import, see above |
| `IMPORT_MOCK_PORT` | `18099` | import. The port of the allowed web server |
| `METRICS_URL` | `BASE_URL/metrics` | caching, foundation |
| `LOGS_CMD` | not set | Secrets in logs, for example `docker compose -f ../pantrypal/compose.yaml logs --since 1m api` |
| `APP_START_CMD` | not set | Configuration check, for example `uv run --project ../pantrypal uvicorn pantrypal.main:app` |
| `SEEDED` | not set | `true` when the seed data is loaded |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| A second, different DNS answer (rebinding) | Unit test with a fake resolver |
| Memory during uploads | `docker stats` |
| The service without Redis | `docker compose stop redis`, then run `recipes.test.ts` and `search.test.ts` |
| Evictions with 64 MB | `redis-cli info stats`, line `evicted_keys` |
| Hit ratio of the search cache | k6, see [performance targets](../README.md#9-performance-targets) |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors and pagination follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own accounts and recipes, so you can run the suite again and again against the same database. It leaves data behind, so do not run it against anything real.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
