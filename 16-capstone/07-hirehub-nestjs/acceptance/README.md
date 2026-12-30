# HireHub — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written with NestJS.

## Run them

Start your service, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
# everything
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/07-hirehub-nestjs/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/07-hirehub-nestjs/acceptance/abac.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

If you have two instances, `BASE_URL` points directly to one of them, and not to nginx. Otherwise the test for metrics means nothing. The test with `MIGRATION_CMD` is the exception.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M2, M3, M8 | Health, errors, validation, pages, logs, metrics |
| [oidc.test.ts](oidc.test.ts) | M2 | Accounts by subject, seven wrong tokens, end of a token, new keys, scopes |
| [abac.test.ts](abac.test.ts) | M3, M4 | The whole table of rights, changes that count at once, own applications, last admin |
| [outbox.test.ts](outbox.test.ts) | M4 | Double clicks, decisions, notifications, killed worker, repeated events |
| [search-sync.test.ts](search-sync.test.ts) | M5 | Order of events, language, filters, facets, pages, new index, search that is down |
| [relevance.test.ts](relevance.test.ts) | M6 | nDCG@10 with the [jobs](relevance/jobs.json) and [judgments](relevance/judgments.json) |
| [migration.test.ts](migration.test.ts) | M7 | Old and new clients, and the change under load |

In files with several milestones, each test is named after the milestone from which it can pass. Run one with `--test-name-pattern "M4"`, or leave one out with `--test-skip-pattern "M8"`.

Up to M7, a job has no `salary_range`, and the tests accept that.

## Your Keycloak

The tests need a Keycloak with your realm, because they create people there. They use its admin API, so give them the first admin account of your *development* server.

They also create four clients (`hirehub-tests`, `hirehub-tests-short`, `hirehub-tests-other-audience`, `hirehub-tests-backoffice`) and the client scope `companies:write`, if they are missing. These clients can sign people in with a password and a secret that is written in [helpers.ts](helpers.ts). This is good for tests, and an open door on a real server. **Never run the tests against a Keycloak that anybody uses.**

If you change `OIDC_AUDIENCE` later, delete the four clients. The next run creates them again.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `KEYCLOAK_URL`, `KEYCLOAK_REALM` | `http://localhost:8180`, `hirehub` | everything from M2 on |
| `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD` | `admin`, `admin` | Creating people |
| `OIDC_AUDIENCE` | `hirehub-api` | The same value as for the service |
| `MAILPIT_URL` | `http://localhost:8025` | outbox |
| `METRICS_URL` | `BASE_URL/metrics` | foundation |
| `LOGS_CMD` | not set | Tokens in logs, for example `docker compose -f ../hirehub/compose.yaml logs --since 1m api1` |
| `APP_START_CMD` | not set | Configuration check, for example `node ../hirehub/dist/main.js` |
| `KEY_ROTATION_TEST` | not set | `true` gives your realm a new key |
| `WORKER_KILL_CMD` | not set | Kills the worker and starts it again, for example `docker compose -f ../hirehub/compose.yaml kill worker && docker compose -f ../hirehub/compose.yaml up -d worker` |
| `REPLAY_CMD` | not set | Publishes old events again, for example `npm --prefix ../hirehub run events:replay -- --minutes 10` |
| `REINDEX_CMD` | not set | Builds a new index, for example `npm --prefix ../hirehub run search:reindex` |
| `SEARCH_STOP_CMD`, `SEARCH_START_CMD` | not set | For example `docker compose -f ../hirehub/compose.yaml stop opensearch` and `… up -d --wait opensearch` |
| `MIGRATION_CMD` | not set | The whole change of M7, see below |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

Run the tests with `KEY_ROTATION_TEST`, `WORKER_KILL_CMD`, `SEARCH_STOP_CMD` and `MIGRATION_CMD` on their own. They stop or change something that the other files need. For example:

```bash
KEY_ROTATION_TEST=true npx tsx --test --test-name-pattern "changed its key" 16-capstone/07-hirehub-nestjs/acceptance/oidc.test.ts
```

### The test for the migration

It can run only once for each database, because a column can be dropped only once.

1. Start the release *before* M7 with an empty database, two instances and nginx.
2. Load your seed data with 1,000,000 jobs.
3. Set `BASE_URL` to nginx, and `MIGRATION_CMD` to the command that does the whole plan, with migrations, deployments and the job for old rows.
4. Run only this test:

```bash
BASE_URL=http://localhost:8000 MIGRATION_CMD="npm --prefix ../hirehub run drill:salary-range" \
  npx tsx --test --test-name-pattern "under load" 16-capstone/07-hirehub-nestjs/acceptance/migration.test.ts
```

It sends 50 requests per second until the command is finished, at most 28 minutes, and then compares every salary that it has written.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| The walls between modules | Your rule in CI, and one import that breaks it |
| The login in a browser, with PKCE | Your script from M2 |
| Sign-in through the login of a company | The second realm |
| Service without Keycloak, Redis or mail server | `docker compose stop`, then use everything else |
| Length of the locks | `log_lock_waits` during the migration |
| Errors in GlitchTip, with release and request ID | `npm run check:error-tracking` |
| Relevance for other words | Your own ten queries |
| Small pull requests | The history of your repository |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own people and companies, so you can run the suite again and again against the same database. It leaves data behind, in your database, in the index and in Keycloak.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
