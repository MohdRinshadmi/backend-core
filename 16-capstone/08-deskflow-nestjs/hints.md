# DeskFlow — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **The tenant is never a parameter.** If a function takes `tenantId`, somebody will pass the wrong one. It lies in the context, and `db.withTenant` reads it there.
- **Two walls with different builders.** The check in the code and the policy in the database fail for different reasons. That is why you want both.
- **A tenant in a path, a subdomain or a header?** A subdomain looks best for customers and needs a wildcard certificate. A path is the easiest to test. Whatever you take, only one place in your code may know.

## M1: foundation

- The user from `POSTGRES_USER` of the Docker image is a superuser. Create the other two roles in a script in `/docker-entrypoint-initdb.d`. It runs only when the volume is new.
- `ALTER DEFAULT PRIVILEGES FOR ROLE deskflow_owner … GRANT … TO deskflow_app` gives the service its rights for tables that do not exist yet.
- `timingSafeEqual` throws if the lengths differ. Compare two hashes, then they never do.
- An interceptor wraps the handler with RxJS. `from(promise).pipe(switchMap(…))` is how you do something slow *before* it, and `of(stored)` is how you skip the handler.
- The interceptor sees the body before it is written, and the status through `getResponse().statusCode`. An error does not pass `map`. It passes `catchError`.
- Reserve the key with `INSERT … ON CONFLICT DO NOTHING`. Whoever gets a row is first. Give the reservation an end, or a crash blocks this key for a day.
- `AsyncLocalStorage.run()` belongs to a middleware. In a guard, there is nothing that you could wrap. So create an empty object in the middleware, and let the guard fill it.

## M2: row-level security

- **Superusers and roles with `BYPASSRLS` ignore all policies. So does the owner of a table,** unless you say `FORCE ROW LEVEL SECURITY`. If your policy seems to do nothing, this is the reason.
- `set_config('app.tenant_id', $1, true)` is `SET LOCAL` with a parameter. `SET LOCAL` itself cannot take one, and building the text yourself is an injection.
- **After the transaction, the setting is an empty text, and not missing.** On a new connection, it is missing. So `current_setting('app.tenant_id')::uuid` fails in both cases, with two different messages. This is what you want. If you write `current_setting('app.tenant_id', true)`, a forgotten tenant looks like an empty table, and you search for hours.
- `USING` filters what is read, and is also used for writing if there is no `WITH CHECK`. An `INSERT` for another tenant gives the error `42501`. An `UPDATE` of a foreign row changes 0 rows, without an error.
- **Unique constraints and foreign keys look past the policies.** If the key is only `id`, a tenant learns from a duplicate that a foreign row exists. This is why `tenant_id` belongs in each of them.
- **A view runs with the rights of its owner** and shows everything. Create it with `security_invoker = true`. Materialized views cannot be protected at all.
- With `PgBouncer` in transaction mode, a normal `SET` ends up at somebody else. `SET LOCAL` is safe.
- Prisma and TypeORM work with this, if everything runs inside *their* transaction object. The usual mistake is one query through the global client in the middle of it.
- Conditions with functions that are not marked `LEAKPROOF`, for example a full text search, are checked only *after* the policy. An index for them may stay unused.
- For the number of a ticket: `UPDATE tenants SET last_ticket_number = last_ticket_number + 1 … RETURNING`. It locks one row for each tenant, so keep the transaction short.

## M2: rich text

- Clean HTML with a parser: `sanitize-html`, or DOMPurify with jsdom. A regular expression loses against `<img title="--&gt;…">`.
- With `sanitize-html`: `allowProtocolRelative: false`, or `//evil.example` stays. Set `allowedSchemes` yourself. The default also allows `http`, `ftp` and `tel`.
- DOMPurify keeps `//evil.example`, too, and `data:` in pictures. Add a hook for addresses.
- "Is there any text left?" Clean it a second time with no tags at all, and trim it.
- Comments, subject and name need three different things: clean HTML stays as it is, plain text is encoded, and a number is a number. If your page shows `&amp;lt;`, you did it twice.
- For the style of the printed page, use a nonce or a hash. Then you do not need `unsafe-inline`.

## M3: logins

- `createRemoteJWKSet` of `jose` keeps the keys, waits at most `timeoutDuration`, and asks again for an unknown `kid` after `cooldownDuration` (30 s). Keep one instance per issuer in a map with a limit.
- It does not remember failures. Write a small wrapper that keeps the error for some seconds.
- Read `iss` from the token *without* checking it only to compare it. Never use it to decide where keys come from.
- `OIDC_REWRITE` changes only the address that you connect to. The comparison with `iss` always uses the original one. The addresses inside the discovery document need the same change.
- "Address is private" must be checked for the resolved IP address, at the moment of the connection. See [ParcelTrack, M7](../04-parceltrack-express/milestones.md) for the same problem with webhooks.
- Keycloak as a SAML bridge: in the realm of the tenant, add an identity provider of the type SAML, and import the descriptor of the other realm.
- With `just_in_time`, `INSERT … ON CONFLICT DO NOTHING` and then `SELECT` survives ten first requests.

## M4: SCIM

- The media type is `application/scim+json`. The JSON parser of Express does not read it unless you tell it to.
- `status` in an error is a *string*. `Resources` and `Operations` begin with a capital letter. `startIndex` begins with 1.
- For the filter, two regular expressions are enough. Reject everything else. If you support more, use a parser, and build SQL only from columns that you know.
- `"False"` is a text that is true in JavaScript. This has kept many fired people signed in.
- The unique index for names needs `lower(user_name)`, and only for accounts that are not deleted: `WHERE deleted_at IS NULL`.
- "All or nothing" is a transaction *and* a check at the end. Read the row with `FOR UPDATE`, apply all operations in memory, write once.
- `meta.location` needs `PUBLIC_URL`. Do not build it from the `Host` header.

## M5: GraphQL

- Install `@apollo/server` **5**. Version 6 exists, but `@nestjs/apollo` 14.3 declares `^5.0.0`, and npm takes the newest one if you do not say it.
- **A guard at a resolver cannot give a 401.** The answer has status 200 and an error with the code of Nest inside. Do the check in a middleware for this path, with the same function that the guard uses.
- **DataLoader needs the same order and the same length** as the IDs that it gets. SQL gives neither. Build a map, then go through the IDs. For a missing one, return `null`.
- "The first five for each ticket": `CROSS JOIN LATERAL (… LIMIT 6)` over the list of ticket IDs, or `row_number()`. Take one more than you need, to know `hasNextPage`.
- The key of the loader for comments contains `first` and `after`, because one query may ask for two different pages. DataLoader compares objects by identity, so set `cacheKeyFn`.
- `Promise.all` in a resolver is fine. `await` in a loop breaks the batches into pieces.
- **Apollo replaces the `code` of an error from a validation rule** with `GRAPHQL_VALIDATION_FAILED`. For `query_too_deep` and `query_too_complex`, check in a plugin, in `didResolveOperation`. There, you also have the variables.
- An error in `didResolveOperation` gives status **500**, unless you add `extensions: { code: "…", http: { status: 400 } }`.
- `graphql-query-complexity` knows variables and default values. You write one estimator: a connection is `first × children`, the objects cost 1 more than their children, everything else costs its children.
- Set `includeStacktraceInErrorResponses: false`. Use `formatError` to replace the message of unexpected errors. Without it, clients read things like `connect ECONNREFUSED db-1`.
- Introspection is refused by Apollo only if `NODE_ENV` is `production`. Set it yourself.

## M6: WebSockets

- `GETDEL` reads and deletes in one step. `GET` and then `DEL` lets two connections in.
- The adapter `@nestjs/platform-ws` compares paths exactly. It cannot do `/t/:tenant/live`. This is one reason why the ticket carries the tenant.
- It accepts the connection before your code runs. So a wrong ticket is a close with `4401`, and not a `401`. The contract allows both.
- Set `maxPayload` at the gateway. The library then closes with `1009` by itself.
- `ws.bufferedAmount` is the amount that waits in your process. Above the limit, use `ws.terminate()`. `ws.close()` puts its message behind everything else that waits.
- A client that does not read does not answer pings either. So the heartbeat finds it as well, but only after megabytes.
- The browser answers pings by itself, and JavaScript never sees them.
- For the viewers: a sorted set for each ticket, with connection and agent as the member, and an end time as the score. The heartbeat moves the end. What is over does not count.
- To close sockets on another instance, send a message through the same pub/sub: "agent 7 of tenant 3 is out".
- If Redis was away, an instance may have missed exactly this message. Check open connections against the database now and then.

## M7: clocks

- Calculate in local time only to find the borders of the office hours. Convert each border to an instant, and add and subtract only instants.
- Luxon or Temporal, both know time zones. `startOf("day").plus({ hours: 9 })` is wrong on two days of the year. Set the hour instead.
- `24:00` is the start of the next day.
- Give the loop an end. With holidays on every open day, there is no due date within a year.
- A job ID must not contain `:`, and must not be only a number. `sla_42_resolution_1800000000` is fine.
- BullMQ ignores a new job with an ID that still exists, also if the old job is finished. This is good here, because the ID contains the date.
- Rules that a job checks: `due_at <= now()`, `completed_at IS NULL`, `breached_at IS NULL`. All in the `WHERE` of one `UPDATE`.
- The clocks of the worker and of PostgreSQL may differ by some milliseconds. If the job is a little early, the `UPDATE` finds nothing. Set the alarm a little later, or let the job wait once more.
- For the sweep over all tenants: a loop over the tenants with `withTenant`, or a function with `SECURITY DEFINER` that returns only IDs of tenants and tickets, or a second role with a policy of its own. Never the owner.
- An index only for running clocks, `(due_at) WHERE completed_at IS NULL AND breached_at IS NULL`, stays small forever.

## M8: fairness

- Groups with fair turns are part of BullMQ *Pro*, which costs money. Do not look for them in the free version.
- **Priorities do not give fairness by themselves.** The small tenant gets a better number, but who decides about the number? If you use "how many jobs of this tenant are waiting" as the priority, you are close to a solution.
- In the version with turns, the truth lies in `import_items`. The dispatcher picks from each tenant at most what is missing up to `IMPORT_TENANT_SHARE`. `FOR UPDATE SKIP LOCKED` allows more than one dispatcher.
- Wake the dispatcher when a job ends *and* with a timer. If it is only one of them, it sleeps one day.
- 1,000 tickets in one statement: `INSERT … SELECT … FROM jsonb_array_elements($1) WITH ORDINALITY`, or `unnest` with arrays.
- `express.json` has one limit for the whole application. For the route of the import, use a second parser with `2mb`, *before* the general one.
- Token bucket: two numbers for each tenant, the tokens and the time of the last change. Take the time from `redis.call("TIME")`, and not from the instances.
- `Retry-After` is the time until *one* token is there, rounded up. Never 0.
- If Redis is away, most teams let requests through and raise an alarm. Write down why you do it, or why not.

## M9: operations

- 500 tenants × 20 routes × 3 classes × 10 buckets are 300,000 time series. This is why the tenant is not a label.
- `proxy_read_timeout` of nginx is 60 s. Without a heartbeat, all quiet connections end after a minute.
- "I see foreign data" is the worst message that you can get. Take it seriously within minutes. The request ID in the answer leads you to the log, and the log to the query.

## Finding a bug

| You see | Look at |
|---------|---------|
| The policy does nothing | You are connected as superuser or as owner |
| `invalid input syntax for type uuid: ""` | A query outside of `withTenant`, on a connection that was used before |
| `unrecognized configuration parameter "app.tenant_id"` | The same, on a new connection |
| `permission denied for table …` | The default rights for `deskflow_app` are missing for a new table |
| Data of the wrong tenant, only under load | `SET` instead of `SET LOCAL`, or a DataLoader that lives longer than a request |
| `401` for every token | `iss` against `connection.issuer`, letter by letter |
| Everybody gets `403`, `not_provisioned` | `externalId` in the directory is not the `sub` |
| Switched off in the directory, and still here | `"False"` as a text, or a cache for accounts |
| Comments at the wrong ticket | The loader returns rows in the order of SQL |
| GraphQL gives 200 for a wrong token | The check is only a guard at the resolver |
| Live updates work with one instance only | Events are sent in memory, and not through Redis |
| A due date is wrong by one hour | You added hours to a local day, and the clocks changed in it |
| Each breach comes twice | The message is sent without looking at the number of changed rows |
| The small tenant waits | One queue for everybody, or all connections of the pool are taken |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
