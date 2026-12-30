# HireHub — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **PostgreSQL has facts, everything else has copies.** If you can build a copy again with one command, a mistake in it is annoying and not terrible.
- **Events say that something changed, not what is true now.** The consumer asks for the current state. Then order and repetition hardly matter.
- **A front door is small.** If `index.ts` of a module exports more than about five things, the wall is only a drawing.
- Two modules in one use case, for example "apply only if the job is open", need one transaction. Pass the transaction through the front door, or let the module `jobs` lock its row in a function of its own. Joining foreign tables is the easy way, and it makes the module impossible to separate.

## M1: NestJS

- **Middleware, guard, interceptor, pipe, handler, filter.** This is the order. Most surprises come from it.
- The JSON parser runs before all guards. So broken JSON gives `400`, even without a token.
- `@ValidateNested()` alone accepts a missing object. Add `@IsDefined()`. It also needs `@Type(() => Location)`, or nothing inside is checked.
- **Do not turn on `enableImplicitConversion`.** It turns `?remote=false` into `true`, because the text is not empty. Convert each field yourself.
- A body that is not JSON reaches your handler as an empty object, and the client hears "title is missing". Check the media type in a middleware and answer `415`.
- `[{"title": "a"}]` is refused by the pipe, but without a field name in the error. Your code for the flat list must not stumble over it.
- The errors are a tree: `property`, `constraints`, `children`. For a list, `property` of a child is the number as text.
- A filter that you register with `useGlobalFilters` cannot use dependency injection. `APP_FILTER` as a provider can. The same is true for guards and pipes.
- Routes match in the order in which they are written. `@Get("jobs/:id")` before `@Get("jobs/featured")` swallows the second one.
- `app.useBodyParser("json", { limit: "64kb" })`. The default is 100 KB.
- `app.enableShutdownHooks()` is off by default. Without it, `SIGTERM` ends the process in the middle of a request.
- Import with `import type` between modules if you need only a type. Your tool for the walls may see it, too. Decide whether this is allowed.

## M2: Keycloak

- **One address inside, one outside.** The browser sees `localhost:8180`, and your container sees `keycloak:8080`. Set `KC_HOSTNAME=http://localhost:8180` and `KC_HOSTNAME_BACKCHANNEL_DYNAMIC=true`. Then `iss` is always the public address, and the address of the keys fits the one who asks. Load the document from `OIDC_DISCOVERY_URL`, and compare `iss` with `OIDC_ISSUER`.
- For development: `start-dev --import-realm`, with the file in `/opt/keycloak/data/import`. The first admin comes from `KC_BOOTSTRAP_ADMIN_USERNAME` and `KC_BOOTSTRAP_ADMIN_PASSWORD`.
- Health needs `KC_HEALTH_ENABLED=true` and has its own port, 9000: `/health/ready`. The image contains no `curl`.
- No `sub` in the access token? The client has lost the client scope `basic`.
- `aud` does not contain your API by itself. Add the mapper of the type "Audience" to a client scope or to the client.
- `createRemoteJWKSet` of `jose` keeps the keys and asks again for an unknown `kid`, but at most once in 30 s (`cooldownDuration`). Without this pause, anybody could make you attack your own Keycloak with invented names. In exchange, a new key can be unknown for up to 30 s.
- `jwtVerify` checks only what you ask for. Give it `issuer`, `audience`, `algorithms` and `clockTolerance`. Then look at `typ` yourself.
- `scope` is one text with spaces. `includes("jobs")` also finds `jobs:write`. Split it first.
- `INSERT … ON CONFLICT (issuer, subject) DO UPDATE … RETURNING id` creates or finds the account, also in a race. Do not run it for every request. Once per person and some minutes is enough, unless name or email differ.
- A person from the second realm gets a new account in `hirehub` at the first login. Your API sees only the issuer `hirehub`. If Keycloak offers to connect it with an existing account by email, think about who can choose email addresses in the second realm.

## M3: rights

- Three results instead of two: allowed, forbidden, invisible. The filter turns them into `200`, `403` and `404`.
- `Reflector.getAllAndOverride` reads the decorator of the method first, and then the one of the class.
- A global guard that finds neither `@Public` nor `@Policy` should throw. Then the first test of a new route fails, and not the first attack.
- Give the loaded job to the handler through the request, with a decorator of your own. Otherwise it is loaded again, and could be different the second time.
- The same rule in two languages, TypeScript for one thing and SQL for lists, drifts apart. A test with random memberships and jobs compares both.
- Hiding a field belongs to the answer, in one function for the list *and* the single view.
- "Last admin": `SELECT … FROM companies WHERE id = $1 FOR UPDATE`, then count, then delete. Locking only the rows that you delete does not help, because the other request deletes another row.

## M4: outbox

- `publish(tx, event)` takes the transaction as its first parameter. Then the compiler protects you.
- Do not remember "the last ID that I have seen". IDs are given when a row is written, and not when the transaction ends. Row 41 can appear after row 42. Ask for `published_at IS NULL`, with a partial index.
- `FOR UPDATE SKIP LOCKED` lets several relays work side by side. First send, then mark, then commit.
- With several consumers, use one queue for each. Then a broken mail server does not stop the notifications.
- BullMQ ignores a new entry if one with the same `jobId` still exists, also a finished one. This helps against doubles, and it silently breaks your replay. Its IDs may not contain a colon.
- **BullMQ gives up on an entry that was interrupted twice.** The default of `maxStalledCount` is 1. When a worker is killed again and again, entries land in "failed", although nothing is wrong with them. Raise the number, or publish failed entries again.
- After a `SIGKILL`, BullMQ needs up to 30 s to notice (`stalledInterval`). This is why some notifications come late.
- For emails, use a `Message-ID` that is built from the event ID. Many mail programs then show two copies as one.
- The time of a notification is the time of the event. If you use the time of the consumer, a list after a failure is in the wrong order.

## M5: OpenSearch

- For development: `discovery.type=single-node`, a fixed heap such as `-Xms512m -Xmx512m`, and the security plugin turned off (`plugins.security.disabled: true`). Never do the last one on a server.
- If it does not start on Linux or in WSL, look at `vm.max_map_count`. It needs 262144.
- **`synonym_graph` belongs only to the `search_analyzer`.** At indexing time, OpenSearch gets the positions wrong for synonyms with several words. As a second advantage, you can change synonyms without building the index anew.
- Order of the filters: lower case, accents, synonyms, stemming. The rules for synonyms go through the filters before them. If stemming comes first, write the rules with whole words and look at `_analyze`.
- "java" must not find "JavaScript". This happens with n-grams or `prefix`. You do not need either here.
- `fuzziness: "AUTO"` allows no mistake up to 2 letters, one from 3, and two from 6. This is generous: `AUTO:5,20` is closer to "one mistake in a long word". `prefix_length: 1` keeps the first letter and makes it faster.
- A `match` query treats `*` and `AND` as text. Without a word that is left after the analyzer, it finds nothing. Both are what you want.
- **Facets without their own filter:** put the filters of the facet fields into `post_filter`, and give each aggregation a `filter` with all the *others*.
- `version_type: "external"` accepts only larger numbers and answers `409` otherwise. With `_bulk`, the whole request is `200`, and each entry has its own status. Read them.
- After a deletion, OpenSearch remembers the version only for 60 s (`index.gc_deletes`). A late event after that creates the document again. This is why closed jobs stay, with a status.
- Written documents can be found after the next refresh, about 1 s later. If nobody has searched for 30 s, the regular refresh stops, and the next search starts it again.
- `total` is exact up to 10,000 (`track_total_hits`). After that, `relation` is `gte`.
- `from` + `size` ends at 10,000. `search_after` does not.
- Reindex without a loss: first let the consumer write into the old *and* the new index, then copy with the same external versions. The version decides who is right, so the order does not matter. Then swap both aliases in *one* `_aliases` request, because only then it is atomic.
- Set a timeout in the client *and* in the query. Without the first one, a server that hangs keeps your request open.

## M6: relevance

- In a small simulation with the formula BM25 and these 60 jobs, the simplest search reached 0.54. With a better analyzer it was 0.68, with weights for the fields 0.76, with synonyms 0.86, and with typing mistakes 0.97. Your numbers will differ, but the order of the steps is a good plan.
- `multi_match` with `best_fields` asks each field alone. "senior engineer java" can be spread over title and skills. Compare it with `cross_fields` and `most_fields`.
- Title before skills before description, for example 5, 3 and 1. The exact numbers matter less than the order.
- A `should` with all words in the title lifts "Sales Manager" over a page that contains both words somewhere.
- Long texts that name every profession are the enemy. The length already counts against them. A lower weight for the description does the rest.
- Do not write a synonym for one query. Ask: is it true for every other query as well? "developer = engineer" helps here, and hurts for "electrical engineer".
- In a filtered search, the frequency of a word still comes from the whole index. So the numbers move a little if your database contains other jobs.

## M7: migration

- **Every `ALTER TABLE` waits for all running transactions on the table, and everybody else waits behind it.** So it is not the change that takes long, but the queue. `SET lock_timeout = '2s'`, and try again.
- Adding an empty column is instant. Since PostgreSQL 11, one with a fixed default is, too.
- A check in two steps: `ADD CONSTRAINT … NOT VALID` is short, and `VALIDATE CONSTRAINT` reads the table without stopping writers.
- `CREATE INDEX CONCURRENTLY` cannot run in a transaction. Your migration tool probably starts one by itself. Look for the option.
- **The trap with old rows:** while release A is being deployed, an old instance may change `salary` in a row where a new instance has already filled the new columns. Then they are not empty, but wrong. So do not look for `IS NULL`, but for rows where old and new differ (`IS DISTINCT FROM`). Start the job only after the last old instance is gone.
- `… WHERE id > $1 ORDER BY id LIMIT 5000` with the last ID is fast from the beginning to the end. `OFFSET` gets slower and slower.
- `SELECT *` with a prepared statement fails after a column has changed: "cached plan must not change result type". Name your columns. ORMs do it, unless you use raw SQL.
- Dropping a column is instant, and there is no way back. Wait some days, and make sure that nothing writes it any more.
- Null is a value here as well: a job without a salary has none before and after.
- Send traffic through nginx for this test. nginx repeats a failed `GET` on the other instance, but not a `POST`. So a clean shutdown matters most for writers.
- Give nginx time to notice that an instance is not ready before you close the port. The open source version of nginx does not ask `/readyz`. Take the instance out of its list yourself, or keep accepting for some seconds.

## M8: operations

- The Sentry SDK must be loaded before everything else, in the first line of `main.ts`. Otherwise it cannot see the other libraries.
- Your exception filter catches all errors, so the SDK sees none. Report the unexpected ones there.
- An alert on "failed entries > 0" is right at the beginning. When you know the normal number, change it.

## Finding a bug

| You see | Look at |
|---------|---------|
| `401` for every token | `iss` of the token against `OIDC_ISSUER`, letter by letter. A slash at the end is a difference |
| It works with `curl` from your computer, and not between containers | Discovery through `localhost` inside a container |
| `401` now and then, only on one instance | Clocks of the containers, or old keys in memory |
| Every query parameter is accepted | The type in the controller is an interface. Interfaces do not exist at runtime |
| Validation finds nothing | No `@Type`, or `import type` for the class of the body |
| A closed job is back in the search | Deleted instead of marked, or written without a version |
| A new job appears only after minutes | The consumer waits behind a broken entry, or the refresh is turned off |
| Facets are empty after a click | The filter is in the query instead of in `post_filter` |
| Results differ from page to page | No unique last criterion in the sort order |
| A synonym does nothing | It is in the wrong analyzer, or the word was stemmed before |
| Notifications are missing after a crash | Entries in "failed", or an outbox that remembers the last ID |
| All requests hang during a migration | One `ALTER TABLE` waits for one forgotten transaction. Look at `pg_stat_activity` for "idle in transaction" |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
