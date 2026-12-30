# HireHub — Build It Step by Step

> Eight milestones from an empty folder to a job board that is easy to search and hard to break. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--a-monolith-with-walls) | A monolith with walls | ●●●○ | 3–4 days |
| [M2](#m2--sign-in-with-keycloak) | Sign in with Keycloak | ●●●○ | 2–3 days |
| [M3](#m3--rights-that-depend) | Rights that depend | ●●●○ | 3 days |
| [M4](#m4--applications-and-the-outbox) | Applications and the outbox | ●●●● | 3–4 days |
| [M5](#m5--a-search-that-stays-right) | A search that stays right | ●●●● | 4 days |
| [M6](#m6--a-search-that-is-good) | A search that is good | ●●●○ | 2 days |
| [M7](#m7--a-change-that-nobody-notices) | A change that nobody notices | ●●●● | 3 days |
| [M8](#m8--operations) | Operations | ●●●○ | 2 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/07-hirehub-nestjs/acceptance/<file>
```

### A folder layout that works

```text
hirehub/
├── src/
│   ├── main.ts            # starts the API
│   ├── worker.ts          # starts relay and consumers, without HTTP
│   ├── config.ts          # the only place that reads process.env
│   ├── modules/
│   │   ├── jobs/
│   │   │   ├── index.ts          # the front door: everything that others may import
│   │   │   ├── jobs.module.ts
│   │   │   ├── domain/           # rules, without Nest, HTTP and SQL
│   │   │   ├── application/      # use cases, and the ports that they need
│   │   │   └── infrastructure/   # controllers, SQL, OpenSearch, mail
│   │   └── identity/  applications/  search/  notifications/    # the same shape
│   └── platform/          # db, outbox, queue, logger, problem details, validation
├── migrations/
├── test/unit/  test/integration/  test/api/
├── relevance/             # the judged queries, and your own ones
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/  docs/threat-model.md
├── keycloak/              # realm for development, without real secrets
├── compose.yaml  nginx.conf  Dockerfile  package.json  package-lock.json  openapi.yaml
```

**Rule of thumb:** `domain` imports nothing from outside. `application` imports `domain`. `infrastructure` may import both. Other modules see only `index.ts`.

---

## M1 — A monolith with walls

**Objective:** a service that starts, fails, logs and deploys properly, with boundaries that a tool protects.

**Topics:** [Layers and ports](../../06-backend-architecture/01-layers-and-ports/), [Monolith vs microservices](../../06-backend-architecture/03-monolith-vs-microservices/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [OpenAPI](../../03-api-development/05-openapi/), [Continuous integration](../../11-devops/08-continuous-integration/), [Pull requests](../../15-development-workflow/05-pull-requests-and-code-review/)

### Steps

1. **Create the project** with the Nest CLI. Turn on `strict` and `noUncheckedIndexedAccess`, ESLint with type-aware rules, and Prettier. Take the versions from the [baseline](../BASELINE.md#1-versions). Commit `package-lock.json`.
2. **Set up the workflow:** Git hooks for format, lint and gitleaks on the staged files, a template for pull requests that asks for test evidence, `CODEOWNERS` with one line for each module, and a protected `main`.
3. **Write `config.ts`.** Check every variable from the [README](README.md#18-set-up) once at the start. If something is wrong, name *every* problem, print no values, and end the process.
4. **Write `compose.yaml`** with PostgreSQL and Redis, each with a healthcheck. Migrations run as their own service that ends before the API starts.
5. **Create the five modules,** still almost empty, with the three layers. Each gets its own schema in PostgreSQL.
6. **Build the walls now,** while there is nothing to repair. Use `dependency-cruiser` or `eslint-plugin-boundaries` with three rules: layers point inwards, other modules only through `index.ts`, no circles. Break each rule once, and see CI fail.
7. **Add the middleware:** request ID first, then the access log, then the body limit of 64 KB. Middleware also sees requests that no route knows. An interceptor does not.
8. **Add one global exception filter** that turns everything into problem details: your own errors, Nest's exceptions, errors of the JSON parser, and unknown ones as `500` without details.
9. **Add one global `ValidationPipe`** that refuses unknown fields, converts to classes, and reports all errors at once with paths such as `skills[1]` and `location.country`. Nest gives you a tree of errors. Turn it into the flat list of the [baseline](../BASELINE.md#2-shared-api-conventions).
10. **Fill three gaps of Nest.** It answers a wrong method with `404` instead of `405`. It accepts bodies that are not JSON as empty ones, instead of `415`. And it accepts a missing nested object, unless you say that it is required.
11. **Add `/healthz`, `/readyz` and `/version`.** `/readyz` checks only PostgreSQL.
12. **Log with pino:** one JSON line per request, with ID, route pattern, status and duration. Every service gets the request ID without passing it by hand (`AsyncLocalStorage`).
13. **Create the table of jobs** with *one* column for the salary (`salary_minor`, `salary_currency`), and a seed script. You will change it in M7, so do not be clever now.
14. **Add the public lists,** `GET /jobs` and `GET /jobs/{job_id}`, with a cursor that nobody can change.
15. **Compare the contract.** Let `@nestjs/swagger` generate a specification, and compare it with [openapi.yaml](openapi.yaml) in CI. A breaking difference fails the build.
16. **Finish the CI:** format, lint, walls, types, tests with real services, `npm audit`, image build. Under 10 minutes. Write the time of each step into the README.
17. **Write the ADR:** why one program, and when would you take a module out? "Because it is modern" is no reason.

**Expected behaviour:** an import from `jobs/infrastructure` in `applications` turns CI red.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone
- [ ] No file in `domain/` imports Nest, and its tests run in milliseconds
- [ ] `foundation.test.ts` passes with `--test-name-pattern "M1"`

---

## M2 — Sign in with Keycloak

**Objective:** trust somebody else's login, and only as far as you can check it.

**Topics:** [OpenID Connect](../../02-authentication-authorization/07-openid-connect/), [OAuth 2](../../02-authentication-authorization/06-oauth2/), [JWT](../../02-authentication-authorization/04-jwt/), [Single sign-on](../../02-authentication-authorization/09-single-sign-on/)

### Steps

1. **Add Keycloak to Compose** on port 8180, with a realm `hirehub` that is imported at the start. Set the public address, so that `iss` is the same for everybody. This is the part where most people lose an evening, so read the [hint](hints.md#m2-keycloak) first.
2. **Create the client `hirehub-web`:** public, authorization code flow, PKCE required, exact redirect addresses. Add a mapper that writes `hirehub-api` into the audience.
3. **Walk through the flow by hand.** Write a small script that opens the browser, waits on a local port for the code, and exchanges it. Print the ID token and the access token, and write down three differences.
4. **Load the keys** through the discovery document. Keep them in memory. Load them again for an unknown `kid`, but not more often than every 30 s. Use `jose`, and do not write this yourself.
5. **Check the token** with the table from [openapi.yaml](openapi.yaml). Allow only RS256. Compare `iss` with your configuration, and never with the token itself.
6. **Refuse ID tokens.** Signature and issuer are right, and even the audience can be. `typ` in the payload tells them apart.
7. **Give one answer for all failures.** Your log says what was wrong, and the client learns only `unauthenticated`.
8. **Create accounts at the first request** by `(iss, sub)`. Ten requests may arrive at the same moment. Copy name and email from the token when they change.
9. **Never look for an account by email.** Write the ADR: what would an attacker need, if you did?
10. **Make it a global guard.** Every route needs a token unless it says `@Public()`. Some routes accept both, and then a wrong token is still an error.
11. **Add scopes:** `openid` for people, `companies:write` for the back office with client credentials. Then add `POST /companies`.
12. **Add single sign-on for one company.** Create a second realm that plays the login of this company, and connect it to `hirehub` as an identity provider. Your API does not change at all. This is the point.
13. **Change the key** in Keycloak while your service runs, and watch your log.

**Expected behaviour:** you stop Keycloak, and everybody with a valid token goes on working.

**Done when**

- [ ] A new route without a decorator asks for a token
- [ ] You signed in through the second realm, and `GET /me` shows a normal account
- [ ] ADR written: checking tokens yourself, against asking Keycloak for each request
- [ ] `oidc.test.ts` passes, once with `KEY_ROTATION_TEST=true`, and `foundation.test.ts` with `--test-name-pattern "M2"`

---

## M3 — Rights that depend

**Objective:** one place that answers "may this person do this with that thing?".

**Topics:** [Access control models](../../02-authentication-authorization/11-access-control-models/), [Broken access control](../../08-security/08-broken-access-control/)

### Steps

1. **Turn the table** from [openapi.yaml](openapi.yaml) into a test first. The cells with `403` and `404` are the important ones.
2. **Write the policy as a pure function:** person (memberships), action, thing (company, department, status, candidate) in, and *yes*, *no* or *invisible* out. *No* becomes `403`, *invisible* becomes `404`.
3. **Add members** with role and departments. Read them from the database for every request. Do not put them into the token, because a token is valid for five more minutes.
4. **Keep the last admin.** Two admins remove each other at the same moment. Checking and then deleting is not enough. Lock the row of the company first.
5. **Connect the policy with decorators.** A route says `@Policy("job.update")`, and a guard loads the job, asks the policy, and passes the job on, so that nobody loads it twice.
6. **Make forgetting impossible.** A route without `@Policy` or `@Public` must not work. Test it by reading all routes of the application.
7. **Know the limit of a guard.** It runs before the body is checked. If the right depends on a field in the body, for example the new department, the use case has to ask the policy again.
8. **Filter lists in SQL,** and not afterwards in code. Otherwise a page with 20 entries shows 3. Create the condition in the same place as the policy, and test that both agree.
9. **Add the life of a job:** draft, published, closed. The rules belong to `domain/`. Each change increases `version` in the same `UPDATE`.
10. **Write a log line for every decision about people:** who, what, which thing, with IDs only.

**Expected behaviour:** you move a recruiter to another department, and the next request with the same token gives `404`.

**Done when**

- [ ] The policy has no `await`, and 100% of its branches are tested
- [ ] A search for `role ===` finds only the policy
- [ ] ADR written: own policy, against OPA, Cedar or CASL
- [ ] `abac.test.ts` passes with `--test-name-pattern "M3"`, and `foundation.test.ts` too

---

## M4 — Applications and the outbox

**Objective:** if it happened, everybody hears about it. If it did not happen, nobody does.

**Topics:** [Outbox and idempotent consumers](../../06-backend-architecture/08-outbox-and-idempotent-consumers/), [Transactions](../../04-databases/05-transactions-and-acid/), [BullMQ](../../09-background-processing/03-bullmq/), [Retries](../../09-background-processing/04-retries-and-dead-letters/)

### Steps

1. **Do it wrong on purpose:** save the application, then send the email in the same request. Stop the mail server. Then kill the process between the two. Write down both results.
2. **Add applications.** The unique index allows one for each person and job. The module asks `jobs` through its front door whether the job is open.
3. **Add the way of an application** as a table in `domain/`. Change the status with a condition, `… WHERE id = $1 AND status = $2`, so that two people cannot both win.
4. **Add the outbox:** one function `publish(event)` that writes a row **with the same transaction** as the change. It must not be possible to call it without a transaction.
5. **Decide what an event contains:** ID, type, time, version of the format, and the IDs of the things. No cover letters and no email addresses.
6. **Write the relay** in the worker: take rows that are not published, put one entry for each consumer into BullMQ, and mark the rows. Several relays may run.
7. **Write the consumer for notifications.** Insert `(consumer, event_id)` into `handled_events` and the notification in one transaction. If the first insert finds a row, stop.
8. **Write the consumer for emails.** Nobody can put the mail server into a transaction. So choose: at most once, or at least once. Here it is at least once. Write down when somebody gets two.
9. **Repeat failures** with growing pauses. After the last attempt, keep the entry and count it in a metric. One broken event must not stop the others.
10. **Add `npm run events:replay`.** It publishes old events again. You need it after a mistake in a consumer, and it proves that your consumers are idempotent.
11. **Clean up:** delete published rows after 14 days, in small batches.
12. **Kill the worker** in a loop while 100 applications arrive.

**Expected behaviour:** you stop Redis for a minute. People apply, and their notifications come when it is back.

**Done when**

- [ ] The wrong version loses an email, and you can say why
- [ ] `handled_events` is in the same transaction as the effect
- [ ] ADR written: outbox and polling, against sending directly, and against reading the log of the database
- [ ] `outbox.test.ts` passes, also with `WORKER_KILL_CMD` and `REPLAY_CMD`, and `abac.test.ts` with `--test-name-pattern "M4"`

---

## M5 — A search that stays right

**Objective:** a second copy of your data that is never wrong for longer than five seconds.

**Topics:** [Elasticsearch](../../10-search-file-handling/08-elasticsearch/), [Keeping the index in sync](../../10-search-file-handling/09-keeping-the-index-in-sync/), [How search works](../../10-search-file-handling/06-how-search-works/)

### Steps

1. **Add OpenSearch to Compose** as a single node with a fixed memory size.
2. **Write the mapping yourself** with `"dynamic": "strict"`. For each field, decide: searched as text, filtered exactly, sorted, or only stored? A skill needs two of these.
3. **Write the analyzers,** and try each with `_analyze` before you index anything: lower case, accents, stop words, stemming, and synonyms only for the search side. Keep a table: word in, words out.
4. **Hide the index behind an alias.** The code knows only `jobs-read` and `jobs-write`. The real names have a number or a date.
5. **Write the consumer.** An event only says "job 7 has changed". Ask the module `jobs` for the current state, and write it with its `version` as an external version. The answer `409` means that something newer is there, which is a success.
6. **Think about closed jobs.** If you delete the document, OpenSearch soon forgets its version, and a late event could bring it back. Keep the document and filter by status.
7. **Write the search:** `q` goes into `must`, everything exact into `filter`. Never build a query from text, and do not use `query_string`.
8. **Add facets** that ignore their own filter. It is the one difficult query of this milestone, so draw it first.
9. **Add pages** with `search_after`. The sort order needs a last criterion that is unique. The cursor holds these values, signed.
10. **Decide about time:** `SEARCH_TIMEOUT_MS`, a clear `503` with `Retry-After`, and no retry in the request of a user.
11. **Write `npm run search:reindex`:** new index, copy everything in batches, take changes during the copy into account, compare the numbers, swap the alias in one step, and keep the old index for a day.
12. **Add a nightly comparison** of ID and version in both databases. It repairs differences and counts them. If the number is not zero, look for the reason.
13. **Turn OpenSearch off,** and use everything else.

**Expected behaviour:** you delete the index, run one command, and the search is complete again.

**Done when**

- [ ] The table with the analyzers is in `docs/`
- [ ] You can explain why your reindex loses no change, with a drawing
- [ ] ADR written: OpenSearch, against the search of PostgreSQL. From which size on is it worth it?
- [ ] `search-sync.test.ts` passes, also with `REINDEX_CMD`, `REPLAY_CMD`, `SEARCH_STOP_CMD` and `SEARCH_START_CMD`

---

## M6 — A search that is good

**Objective:** a number for "good", so that you can improve it and notice when it gets worse.

**Topics:** [Relevance](../../10-search-file-handling/10-relevance-and-semantic-search/), [How search works](../../10-search-file-handling/06-how-search-works/)

### Steps

1. **Look at the data:** [jobs.json](acceptance/relevance/jobs.json) has 60 jobs, and [judgments.json](acceptance/relevance/judgments.json) has 18 queries with grades: 3 is perfect, 2 is good, 1 is a little useful. Say for five queries whether you agree.
2. **Write nDCG@10 yourself.** It has two lines. Calculate one example on paper.
3. **Write a runner,** `npm run relevance`, that loads the jobs into an index of its own and prints one line for each query, the worst first.
4. **Measure the simplest search:** all fields equal, standard analyzer. Write down the number. This is your baseline.
5. **Change one thing at a time** and measure after each: analyzer, weights for the fields, synonyms, typing mistakes, both words in the title. Keep a table with the numbers in `docs/`.
6. **Ask `_explain`** for a result that stands too high. You will meet the recruiter whose text names every profession.
7. **Add ten queries of your own** before you tune further, and do not look at them while tuning. If the first number rises and the second falls, you are learning the answers by heart.
8. **Put it into CI:** the build fails under 0.75, or if one query falls by more than 0.2.
9. **Search for "java"** and look for JavaScript jobs in the results.

**Expected behaviour:** you remove the synonyms, and CI names the queries that got worse.

**Done when**

- [ ] A table shows what each step brought, also the ones that did not help
- [ ] Your number is better than your baseline, on your own ten queries as well
- [ ] `relevance.test.ts` passes

---

## M7 — A change that nobody notices

**Objective:** replace a column in a busy table with a million rows, without one failed request.

**Topics:** [Migrations](../../04-databases/09-migrations/), [Continuous delivery](../../11-devops/09-continuous-delivery/), [Branching strategies](../../15-development-workflow/02-branching-strategies/), [Versioning and evolution](../../03-api-development/04-versioning-and-evolution/)

### Steps

1. **Tag the release before the change,** for example `v1.6.0`. The test starts there.
2. **Do it wrong once,** on a copy with 1,000,000 rows and with traffic: rename the column, or set a new one with one large `UPDATE`. Look at `pg_locks`, and write down how long others waited.
3. **Write the plan first.** Old and new code run at the same time during every deployment, so each step must work with the code before *and* after it:

   | Step | Kind | What happens |
   |---|---|---|
   | 1 | Migration | Add `salary_min_minor` and `salary_max_minor`, empty |
   | 2 | Release A | Writes old and new columns, reads the old one |
   | 3 | Job | Fills old rows in batches |
   | 4 | Migration | Adds the check lower ≤ upper, without a long lock |
   | 5 | Release B | Reads the new columns, still writes both. The API shows `salary_range` |
   | 6 | Release C | Does not know the old column any more |
   | 7 | Migration | Drops the old column |

4. **Make each step its own small pull request.** Each can be deployed alone, and after each you could stop for a month.
5. **Set `lock_timeout`** for every migration, and repeat if it fails. A migration that waits for a lock stops everybody who comes after it.
6. **Write the job for old rows:** in batches by ID, a short pause after each, can be stopped and continued. It must not overwrite what somebody has changed meanwhile.
7. **Extend the API** without breaking it: `salary` stays and is the lower end. Describe it as deprecated. Decide what happens if an old client changes only `salary`.
8. **Remember the second database.** The index needs a new field, too. Use your reindex from M5, and find the right place for it in the plan.
9. **Deploy without a gap:** one instance after the other. It gives `503` on `/readyz`, finishes its requests, and only then ends.
10. **Write one command that does the whole plan,** for example `npm run drill:salary-range`. This is `MIGRATION_CMD`. In real life, days lie between the steps.
11. **Plan the way back** for each step. From which step on is there none?

**Expected behaviour:** a graph of errors during the change that is a flat line at zero.

**Done when**

- [ ] The history of `main` shows at least four pull requests for this change
- [ ] The longest wait for a lock was under 100 ms, with evidence
- [ ] ADR written: the way back for each step
- [ ] `migration.test.ts` passes, once with `MIGRATION_CMD` and 1,000,000 seeded jobs

---

## M8 — Operations

**Objective:** you learn about a problem from your tools, and not from a user.

**Topics:** [Error tracking](../../12-monitoring/10-error-tracking-and-profiling/), [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/)

### Steps

1. **Add GlitchTip** and a Sentry SDK, in the API *and* in the worker. Each error carries release, environment and request ID. Only unexpected errors go there: a `422` is not a bug.
2. **Clean the reports.** No tokens, no bodies, no email addresses. Look at one report with the eyes of a data protection officer.
3. **Write `npm run check:error-tracking`.** It sends a test error through the same code and prints its ID. Then find it in GlitchTip with its release. Do not add a route for it.
4. **Add metrics:** requests by route, *age of the oldest unpublished event*, waiting and failed entries for each consumer, time from change to index, searches without a result, refused tokens by reason.
5. **Look at searches without a result** once a week. This list is the best source for new synonyms.
6. **Shut down in the right order.** The API: `/readyz` gives `503`, wait for nginx, finish requests, close. The worker: take nothing new, finish, close. Test it with a deployment under load.
7. **Write the seed script** for the full amount, and measure the targets. Save the results in `docs/perf/`.
8. **Build the dashboard** and four alerts: errors, old events in the outbox, failed entries, search without answers.
9. **Write the runbooks:** "the search shows old jobs", "nobody can sign in", "one consumer fails for every event", "a migration waits for a lock".
10. **Write the threat model** with the table from the [README](README.md#14-security-requirements), and one test for each line.

**Expected behaviour:** you put a bug into one consumer. An alert comes, GlitchTip shows the line, you repair it, and a replay brings back what was missed.

**Done when**

- [ ] The whole acceptance suite passes with all variables
- [ ] You did the last exercise with a clock, and wrote down the times
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
