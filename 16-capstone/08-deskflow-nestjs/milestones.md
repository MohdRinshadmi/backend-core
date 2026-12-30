# DeskFlow — Build It Step by Step

> Nine milestones from an empty folder to a help desk that many companies can trust at the same time. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--a-foundation-that-knows-its-tenants) | A foundation that knows its tenants | ●●○○ | 3 days |
| [M2](#m2--walls-in-the-database) | Walls in the database | ●●●● | 4–5 days |
| [M3](#m3--every-company-brings-its-own-login) | Every company brings its own login | ●●●○ | 2–3 days |
| [M4](#m4--accounts-from-the-directory) | Accounts from the directory | ●●●○ | 2–3 days |
| [M5](#m5--one-screen-one-request) | One screen, one request | ●●●○ | 3 days |
| [M6](#m6--live-updates) | Live updates | ●●●● | 3–4 days |
| [M7](#m7--clocks-that-know-office-hours) | Clocks that know office hours | ●●●● | 4 days |
| [M8](#m8--noisy-neighbours) | Noisy neighbours | ●●●● | 3 days |
| [M9](#m9--operations) | Operations | ●●●○ | 2 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/08-deskflow-nestjs/acceptance/<file>
```

### A folder layout that works

```text
deskflow/
├── src/
│   ├── main.ts                # starts the API
│   ├── worker-timers.ts       # SLA alarms, and nothing else
│   ├── worker-imports.ts      # everything that may take long
│   ├── config.ts              # the only place that reads process.env
│   ├── modules/
│   │   ├── tenants/           # tenants, connections, limits, back office
│   │   ├── agents/            # accounts, roles, service tokens, SCIM
│   │   ├── tickets/           # tickets, comments, cleaning HTML, imports
│   │   ├── sla/
│   │   │   ├── domain/        # office hours and clocks: pure functions
│   │   │   └── …
│   │   ├── graphql/           # resolvers and loaders, no rules of their own
│   │   └── live/              # WebSockets
│   └── platform/              # db with tenant, auth, idempotency, limits, logger, errors
├── migrations/
├── test/unit/  test/integration/  test/api/
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/  docs/threat-model.md
├── keycloak/                  # two realms for development, without real secrets
├── compose.yaml  nginx.conf  Dockerfile  package.json  package-lock.json  openapi.yaml  schema.graphql
```

---

## M1 — A foundation that knows its tenants

**Objective:** a service that starts, fails and logs properly, and in which every line of code can ask "for which tenant?".

**Topics:** [Monolith vs microservices](../../06-backend-architecture/03-monolith-vs-microservices/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [Idempotency](../../01-http-fundamentals/16-idempotency/)

### Steps

1. **Do the set-up of a NestJS service** as in [HireHub, M1, steps 1 to 4 and 6 to 12](../07-hirehub-nestjs/milestones.md#m1--a-monolith-with-walls): project, workflow, `config.ts`, Compose, walls between modules, middleware, exception filter, validation, the three gaps of Nest, health, logs. If you have built HireHub, copy it, and read every line again.
2. **Create two roles in PostgreSQL** before the first table. `deskflow_owner` owns the tables and runs the migrations. `deskflow_app` is for the service, and it may only read and write rows. The user that comes with the Docker image is a superuser. Your service must never use it.
3. **Create the table `tenants`** and the paths of the back office. The key arrives in `X-Api-Key`. Hash it, and compare it with `BACK_OFFICE_KEY_SHA256` in constant time.
4. **Check the settings of the identity provider:** a valid address, no query, no private host in production. `(issuer, audience)` is unique, and the issuer alone is not.
5. **Write the idempotency interceptor.** It reserves the key, runs the handler, stores status and body, and repeats them for the same key. Decide what happens if the process dies in the middle, and if the handler fails with `500`.
6. **Mark routes** that accept a key with a decorator, for example `@Idempotent()`. The interceptor ignores all others.
7. **Write the tenant context.** A small object with the tenant, the caller and the request ID lies in `AsyncLocalStorage`. The guard fills it from the path in M2. Now, fill it with the request ID, and let the logger read it.
8. **Decide what the interceptor for logging does,** and what the middleware does. Requests that a guard refuses never reach an interceptor, but you want to see them.
9. **Write the ADR:** one table for all tenants, one schema for each, or one database for each? Compare the cost of 500 tenants, a migration, a backup for one tenant, and a mistake.
10. **Finish the CI:** format, lint, walls, types, tests with real services, `npm audit`, image build. Under 10 minutes.

**Expected behaviour:** ten equal requests with the same key arrive together. One tenant exists afterwards, and nobody hears `slug_taken`.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone
- [ ] The service runs as `deskflow_app`, and `SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user` gives two times `false`
- [ ] ADR written: how tenants are separated
- [ ] `foundation.test.ts` passes with `--test-name-pattern "M1"`

---

## M2 — Walls in the database

**Objective:** a developer forgets the tenant in a query, and nothing leaks.

**Topics:** [Relational modeling](../../04-databases/01-relational-modeling/), [Broken access control](../../08-security/08-broken-access-control/), [Authentication and authorization](../../02-authentication-authorization/01-authn-vs-authz/), [XSS](../../08-security/03-xss/), [CSP](../../08-security/04-csp-and-security-headers/), [Test data and isolation](../../13-testing/08-test-data-and-isolation/)

### Steps

**The walls**

1. **Create the tables** `agents`, `service_tokens`, `tickets` and `comments`. Each key begins with `tenant_id`, and each foreign key takes `tenant_id` with it.
2. **Turn on row-level security** for each of them, with one policy: `tenant_id` is equal to the setting `app.tenant_id`. Check reading *and* writing.
3. **Write `db.withTenant(work)`.** It opens a transaction, sets `app.tenant_id` for this transaction only, runs the work, and ends it. It takes the tenant from the context of M1. There is no other way to a connection, and a lint rule forbids importing the pool elsewhere.
4. **Break it on purpose.** Write a test that calls `SELECT * FROM tickets` without a condition, as tenant A, with rows of B in the table. Then one without `withTenant`. The second one must *fail*, and not return an empty list.
5. **Test for the future.** Copy [rls-audit.sql](acceptance/rls-audit.sql) into your tests as `npm run check:rls`. Then a new table without a policy fails in CI, and not in production.

**The door**

6. **Add Keycloak** to Compose, as in the [hints of HireHub](../07-hirehub-nestjs/hints.md#m2-keycloak). Create two realms, one for each of two companies.
7. **Write the check of the token** with the table from [openapi.yaml](openapi.yaml): tenant from the path, its issuer, its audience, signature, end, type. Use `jose`.
8. **Create accounts** at the first request, if the tenant has `just_in_time`. The first admin comes from the back office.
9. **Write the tenant guard and the role guard.** The first one finds out who it is, and fills the context. The second one reads `@Roles("admin")`. A route without a rule must not work.
10. **Add service tokens.** 256 random bits, shown once, stored as SHA-256. The purpose decides which routes they open.
11. **Answer strangers all alike.** Unknown tenant, wrong token, token of another tenant: one status, one text, and about the same time.

**The tickets**

12. **Add tickets** with a number that counts in each tenant. Two tickets at the same moment must not get the same number, and `max(number) + 1` is not the way.
13. **Add comments** with HTML. Clean it with an allow-list when it arrives. Keep the original too, so that you can clean it again when the rules change. The API never shows the original.
14. **Write `npm run tickets:clean-again`.** One day, somebody will find a hole in the library.
15. **Add the page for printing.** The body is clean HTML. Subject and name are plain text, so they need encoding. Give the page a policy of its own.
16. **Keep the last admin.** Two admins remove each other at the same moment. See [HireHub, M3](../07-hirehub-nestjs/milestones.md#m3--rights-that-depend).

**The tests**

17. **Write a factory** that creates a tenant with everything it needs. Each test gets its own one. Then tests can run side by side, and each one is also a test for isolation.
18. **Build the matrix from your routes,** not by hand: every route × every role, and every route × a foreign tenant. A new route without an expectation fails.

**Expected behaviour:** you delete the `WHERE` from a query, and the tests for isolation still pass.

**Done when**

- [ ] The query of the audit finds nothing, and finds a table that you add without a policy
- [ ] `EXPLAIN` of the ticket list uses an index that starts with `tenant_id`, as the role `deskflow_app`
- [ ] ADR written: why both, a check in the code and a check in the database
- [ ] `tenant-isolation.test.ts` passes, once with `PSQL_CMD`. `rich-text.test.ts` passes, and `foundation.test.ts` with `--test-skip-pattern "M9"`

---

## M3 — Every company brings its own login

**Objective:** a new customer connects their login with one request, and a broken login of one customer stays their problem.

**Topics:** [Single sign-on](../../02-authentication-authorization/09-single-sign-on/), [OpenID Connect](../../02-authentication-authorization/07-openid-connect/), [SSRF](../../08-security/07-ssrf/), [Blast radius](../../14-production-engineering/04-blast-radius/)

### Steps

1. **Keep one set of keys per issuer.** The first request loads it, all others use it. Limit how many sets you keep, because issuers come from settings that customers send you.
2. **Load keys safely.** A timeout, no redirects, a limit for the size, and no private addresses in production. The discovery document must name exactly the issuer that you asked for.
3. **Remember failures** for some seconds. Otherwise each request to a broken provider waits for the whole timeout.
4. **Do not let many requests load the same keys.** Thirty requests at the same moment mean one load.
5. **Answer `503`** if keys cannot be loaded, and `401` if they are there and the signature is wrong. The first one is not the fault of the person.
6. **Refuse ID tokens,** as in HireHub.
7. **Look at the account in every request:** active, not deleted, tenant not suspended. A cache makes this faster and also makes it wrong for its lifetime. Write down what you chose.
8. **Think like a customer who attacks.** They run their own identity provider and can put anything into a token. Write down every claim that you use, and what happens if it lies.
9. **Connect a company that has only SAML.** Create one more realm that plays this company as a SAML identity provider, and connect it to the realm of the tenant. Your code does not change. That is the reason to have Keycloak in between.
10. **Write the guide for customers:** half a page, "how to connect your login". Which address, which audience, which claims?

**Expected behaviour:** one identity provider is gone. Its tenant gets `503` after three seconds, and then at once. Nobody else notices.

**Done when**

- [ ] You signed in through SAML, and `GET /me` shows a normal account
- [ ] A new key in one realm works without a restart
- [ ] ADR written: one realm per tenant, against one realm for all
- [ ] `tenant-sso.test.ts` passes

---

## M4 — Accounts from the directory

**Objective:** when a company switches somebody off, it counts here and now.

**Topics:** [Single sign-on](../../02-authentication-authorization/09-single-sign-on/), [Sessions and tokens](../../02-authentication-authorization/05-refresh-tokens/), [Errors and validation](../../03-api-development/02-errors-and-validation/)

### Steps

1. **Read RFC 7644, sections 3.1 to 3.5,** and look at the examples in RFC 7643. An hour is enough. SCIM has its own rules for media type, errors, pages and names, and they differ from ours.
2. **Create the module** with its own exception filter, because errors look different here. The guard accepts only tokens with the purpose `scim`.
3. **Write the mapping** between a SCIM user and an agent as two pure functions. `externalId` is the `sub` of the login. Say so in your guide for customers, because without it nobody can sign in.
4. **Add reading:** one user, the list with `startIndex` and `count`, and the two filters. A directory always asks "do you know this one?" before it creates somebody.
5. **Add creating.** Unknown attributes are ignored, which is the opposite of the rest of your API. Two requests for the same person at the same moment give one account and one `409`.
6. **Add `PATCH`.** Collect the dialects from [openapi.yaml](openapi.yaml) in a table of tests first. Apply all operations to a copy, check the result, and save it once.
7. **Add switching off.** In one transaction: `active` is false, and open tickets lose their assignee. Solved tickets and comments keep the name.
8. **Add `DELETE`** as a mark, and not as a deletion. If the same person comes back, they get their old account.
9. **Decide who wins** if an admin changes a role in DeskFlow, and the directory says something else a day later.
10. **Try a real directory** if you like. Several identity providers offer free developer accounts that speak SCIM. For the tests, none is needed.

**Expected behaviour:** you sign in, somebody switches you off, and your next click gives `403`, although your token is valid for four more minutes.

**Done when**

- [ ] The table of dialects has at least ten lines, and all pass
- [ ] ADR written: how fast a deactivation counts, and what it costs
- [ ] `scim.test.ts` passes

---

## M5 — One screen, one request

**Objective:** 50 tickets with people and comments, with four queries.

**Topics:** [GraphQL](../../03-api-development/06-graphql/), [ORMs, N+1 and pools](../../04-databases/08-orms-and-connection-pools/), [Broken access control](../../08-security/08-broken-access-control/)

### Steps

1. **Set up `@nestjs/graphql`** with the file [schema.graphql](schema.graphql) as the source, under `/t/{tenant}/graphql`. Generate the types from it.
2. **Check who asks before GraphQL begins.** A guard at a resolver answers with status 200 and an error inside. The contract wants a real `401`. Use one function for both ways in.
3. **Write resolvers the simple way first,** without loaders. Count the queries for 50 tickets. Write the number down, you will need it in interviews.
4. **Count for real.** Add the two metrics from [openapi.yaml](openapi.yaml), and a line in the log for each operation with the number of queries.
5. **Add a DataLoader** for agents, by ID. Create it anew for each request. A loader that lives longer is a cache, and it would give the person of one tenant to another one.
6. **Add a loader for comments.** This one is harder, because it needs the first five of *each* ticket, in one query.
7. **Add connections** with cursors, and share the code with the lists of the REST API.
8. **Limit the depth and the cost.** The rule is in the head of [schema.graphql](schema.graphql). Take variables, aliases, fragments and default values into account. Refuse before the first query runs.
9. **Hide internals.** No stack traces, no messages of the database, no list of operations in one request. Decide about introspection in production.
10. **Check the walls again.** Loaders run through `db.withTenant`, too. Each batch is a short transaction of its own.

**Expected behaviour:** the log shows 4 queries for the screen. Without loaders, it was more than 200.

**Done when**

- [ ] The resolver code contains no SQL and no rule about rights
- [ ] The number before and after is in your README
- [ ] ADR written: GraphQL for reading and REST for commands
- [ ] `graphql.test.ts` passes

---

## M6 — Live updates

**Objective:** something happens, and everybody who should know sees it, on every instance, and nobody else.

**Topics:** [WebSockets](../../03-api-development/08-websockets/), [Redis](../../05-caching/03-redis/)

### Steps

1. **Add the tickets for the door:** random, valid for 30 s, in Redis, used up with one atomic command. They contain tenant and agent.
2. **Open `/live`** with `@nestjs/platform-ws`. Take the ticket, or close with `4401`. No message counts before that.
3. **Write the messages** as a type with one case for each. Check everything that arrives, like the body of a request. Limit the size of a message and the number of subscriptions.
4. **Check the right to subscribe.** `ticket:<id>` needs a look into the database, through `db.withTenant`. The names of your channels in Redis begin with the tenant.
5. **Send events after the commit,** and never before. Somebody could read the old state otherwise.
6. **Spread them over all instances** with Redis pub/sub. Each instance subscribes once per tenant with open sockets, and not once per socket.
7. **Add heartbeats.** Ping, and end connections that did not answer the last two. A phone in a tunnel sends no goodbye.
8. **Protect your memory.** Before each send, look at how much already waits for this client. Above the limit, end the connection at once. A polite goodbye would have to wait in the same line.
9. **Add the viewers** of a ticket. One person with two tabs counts once. If an instance dies, its viewers must disappear without help.
10. **End connections** of people who were switched off, and of suspended tenants, on every instance. And end every connection after `WS_MAX_AGE_MS`.
11. **Shut down gently:** close with `1001`, spread over some seconds. If all clients return at the same moment, they are an attack.
12. **Write a small client** for the console that connects again with a growing, random pause, and then loads the current state. Pub/sub forgets what nobody heard.

**Expected behaviour:** you pull the plug of one of two clients. The other one sees within seconds that the first is gone.

**Done when**

- [ ] 5,000 connections were open for ten minutes, and you know the memory for each
- [ ] ADR written: WebSockets, against server-sent events. What do you need the second direction for?
- [ ] `websocket.test.ts` passes, once with `BASE_URL_2`

---

## M7 — Clocks that know office hours

**Objective:** a promise that is kept in minutes, and across weekends, holidays and the change of the clocks.

**Topics:** [BullMQ](../../09-background-processing/03-bullmq/), [Scheduling](../../09-background-processing/06-scheduling-and-cron/), [Idempotent consumers](../../06-backend-architecture/08-outbox-and-idempotent-consumers/)

### Steps

**The calculation**

1. **Write two pure functions:** "when is it due, if I start now with so many seconds left?" and "how many seconds were used between these two moments?". Both take the office hours. No database, no clock of the computer.
2. **Test them with this table.** Offices are open Monday to Friday, 09:00 to 17:00, if nothing else is said:

| Start (UTC) | Time zone | Seconds | Special | Due (UTC) |
|---|---|---|---|---|
| Fri `2027-01-15T15:30:00Z` | Europe/Berlin | 3,600 | | Mon `2027-01-18T08:30:00Z` |
| Fri `2027-01-15T15:30:00Z` | Europe/Berlin | 3,600 | Holiday on `2027-01-18` | Tue `2027-01-19T08:30:00Z` |
| Fri `2027-01-15T08:00:00Z` | Europe/Berlin | 28,800 | Ends with the day | Fri `2027-01-15T16:00:00Z` |
| Sat `2027-01-16T12:00:00Z` | Europe/Berlin | 1,800 | | Mon `2027-01-18T08:30:00Z` |
| Mon `2027-01-18T10:30:00Z` | Europe/Berlin | 7,200 | 09–12 and 13–17 | Mon `2027-01-18T13:30:00Z` |
| Mon `2027-01-18T11:00:00Z` | Asia/Kathmandu | 3,600 | | Tue `2027-01-19T04:00:00Z` |
| Fri `2027-03-26T15:30:00Z` | Europe/Berlin | 3,600 | Summer time starts on Sunday | Mon `2027-03-29T07:30:00Z` |
| Sat `2027-03-27T23:00:00Z` | Europe/Berlin | 19,800 | Every night 00–06. This night has only 5 hours | Sun `2027-03-28T22:30:00Z` |

3. **Add a property test:** for random hours, starts and lengths, the seconds between start and due date are exactly the seconds that you asked for.
4. **Write the clocks** as a small state machine in `domain/`: start, pause, go on, complete, new target. Each returns the new state. The rules are in [openapi.yaml](openapi.yaml) under `SlaClock`.

**The alarm**

5. **Save the clocks** in the transaction of the change. The date in PostgreSQL is the truth.
6. **Set an alarm** with BullMQ after the commit: a delayed job whose ID consists of ticket, clock and date. The same alarm twice is then one alarm.
7. **Do not delete old alarms.** When a job runs, it asks the database: is this clock still running, and is it really late? One `UPDATE` with these conditions gives the answer, and has one winner.
8. **Send `sla.breached`** only if this `UPDATE` changed a row.
9. **Sweep.** Every `SLA_SWEEP_MS`, look for dates in the past without a breach. This repairs everything: a crash between commit and alarm, a Redis that forgot, a worker that was down.
10. **Solve the riddle of the sweep:** it has to look into all tenants, but the service sees only one at a time. There are at least three good answers. Write down yours.
11. **Give timers their own worker** and their own queue. You will be glad in M8.

**Expected behaviour:** you empty Redis while ten clocks run. All ten are noticed.

**Done when**

- [ ] The functions for the calculation have no `await` and no `Date.now()`
- [ ] You killed the worker while a clock ran out, and the breach came after the restart, once
- [ ] ADR written: an alarm for each clock *and* a sweep. Why not only one of them?
- [ ] `sla.test.ts` passes, once with `REDIS_FLUSH_CMD`

---

## M8 — Noisy neighbours

**Objective:** the largest tenant has a busy day, and nobody else can tell.

**Topics:** [Priorities and fairness](../../09-background-processing/07-priorities-and-fairness/), [Rate limiting](../../07-performance-scalability/08-rate-limiting/), [Blast radius](../../14-production-engineering/04-blast-radius/)

### Steps

1. **Make the problem visible first.** Build the import in the obvious way: 10,000 tickets become 10,000 jobs in one queue. Then let a small tenant import ten tickets, and measure how long they wait. Keep the graph.
2. **Limit requests per tenant** with a token bucket in Redis, in one atomic script, with the time of Redis. Both instances share it. The numbers come from the tenant.
3. **Put the limit in the right place:** after the check of the token. Otherwise a stranger with wrong tokens can use up the share of a customer. Strangers get a limit of their own, by address.
4. **Decide what happens without Redis.** Closed for everybody, or open without limits?
5. **Accept imports quickly.** Check all tickets, save them as `import_items` in one statement, and answer `202`.
6. **Limit what may wait.** More than `queued_tickets`: `429`.
7. **Take turns.** A dispatcher looks at which tenants have waiting items, and puts at most `IMPORT_TENANT_SHARE` of each into the queue. When some are done, it adds more. So the queue is always short, and everybody is in it.
8. **Make each item happen once.** Ticket and mark at the item are saved in one transaction. A worker that dies and repeats creates nothing twice.
9. **Keep the timers apart.** Another queue, another process, its own small pool of connections.
10. **Limit the database, too:** `statement_timeout`, and a limit for the connections that imports may use. A fair queue does not help if one tenant holds all connections.
11. **Measure again** with the same scenario, and put both graphs side by side.
12. **Write down what is still shared,** and what would break first. This list is your blast radius.

**Expected behaviour:** 10,000 tickets wait. A small tenant imports ten, and they are there after a second or two.

**Done when**

- [ ] Both graphs are in `docs/perf/`, with the longest wait of the small tenant
- [ ] ADR written: own turns, against priorities, against one queue per tenant, against a paid product
- [ ] `noisy-neighbour.test.ts` passes, once with `BASE_URL_2`

---

## M9 — Operations

**Objective:** you see which tenant has a problem before they write a ticket about your help desk.

**Topics:** [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/)

### Steps

1. **Add metrics:** requests by route, waiting time for a connection, open sockets and why they ended, delay of the timers, waiting items, refused requests, failed loads of keys.
2. **Do not put the tenant into a label.** Put it into the logs, and write a query for "the ten loudest tenants of the last hour".
3. **Log every use of the back office key,** and every change of roles, tokens and accounts: who, what, when, for which tenant.
4. **Shut down in the right order.** API: `/readyz` gives `503`, wait for nginx, close the sockets, finish requests. Workers: take nothing new, finish, end. Test it with a deployment under load.
5. **Set up nginx for WebSockets:** upgrade headers, and a timeout that is longer than your heartbeat.
6. **Write the seed script** for the full amount, with one very large tenant. Averages hide the problems of the large one.
7. **Measure the targets** from the [README](README.md#9-performance-targets), also the cost of row-level security. Save plans in `docs/explain/` and results in `docs/perf/`.
8. **Build the dashboard** and four alerts: errors, late timers, items that wait too long, keys that cannot be loaded.
9. **Write the runbooks:** "a customer cannot sign in", "a customer says that they see foreign data", "timers are late", "one tenant is too loud".
10. **Practise the second one.** Whom do you call, what do you switch off, and how do you find out what was really shown?
11. **Export and delete a tenant.** A contract ends. Write the script that hands over all their data, and one that removes it. Row-level security makes the first one easy.
12. **Write the threat model** with the table from the [README](README.md#14-security-requirements), and one test for each line.

**Expected behaviour:** an alert tells you that the login of a tenant is broken, and you write to them first.

**Done when**

- [ ] The whole acceptance suite passes with all variables
- [ ] You did step 10 with a clock, and wrote down the times
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
