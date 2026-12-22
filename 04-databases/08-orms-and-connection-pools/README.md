# Topic 08 — ORMs, N+1 and Connection Pools

> An ORM saves typing. It does not save you from understanding the SQL it writes or the connections it uses.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**The ORM is an interpreter.** You speak TypeScript, the database speaks SQL, and the interpreter makes daily talk easy. But if you ask "the name of each guest's doctor" for fifty guests, a careless interpreter walks to the archive fifty times (N+1). You need enough SQL to notice.

**The connection pool is a taxi rank.** Ten taxis serve hundreds of people, as long as each trip is short and each taxi comes back. If a driver waits an hour outside a shop (an HTTP call while holding a connection), or never returns (a leak), the queue grows, while the roads themselves are empty.

## Three levels of abstraction

| Level | Examples | Trade |
|---|---|---|
| Driver + SQL | `pg`, `postgres` | Full control, hand-written mapping |
| Query builder | Kysely, Drizzle | Typed SQL that still looks like SQL |
| ORM | Prisma, TypeORM | Fast CRUD, hidden queries |

Mixing is normal: the ORM for simple writes, SQL for reports.

## N+1

```ts
const orders = await repo.find({ take: 50 });            // 1 query
for (const o of orders) console.log(o.customer.name);    // 50 more, if lazily loaded
```

It is invisible in development with 5 rows. In production each query costs a network round trip. Fixes:

- **Join**, for to-one relations.
- **Second query with `IN` / `= ANY($1)`**, for to-many relations. Joining two to-many relations at once multiplies rows: 10 tags × 20 comments = 200 rows per post.
- **DataLoader**, in GraphQL.

**Catch it** by logging the query count per request, and asserting it in tests.

## Connection pools

Opening a Postgres connection costs TCP, TLS, authentication and a **new server process** that uses several megabytes. A pool keeps a few open and lends them out.

**How big?** Smaller than you think. A database with 8 cores can actively run only so many queries at once. Beyond that they compete. A common starting point is `cores × 2`, then measure.

```
20 app instances × pool of 20 = 400 connections. Postgres allows 100 by default.
```

Multiply before you deploy. Serverless and autoscaling make this worse. Put **PgBouncer** in transaction mode between them; check that your driver's prepared statements and any session state (`SET`, advisory locks, `LISTEN`) work in that mode.

## Pool exhaustion

Symptoms: every endpoint is slow at once, the database is **idle**, and requests time out "acquiring connection". Causes:

- Connections not released on an error path. Use `finally`.
- Slow work, such as an HTTP call, while holding a connection.
- **Self-deadlock:** inside a transaction, some code asks the pool for a *second* connection. When every request does this, all wait for ever.

Set an acquire timeout so you fail clearly instead of hanging.

## In production

- Measure waiting time for a connection, separately from query time. It shows pool trouble immediately.
- Set `application_name` per service, so you can see in `pg_stat_activity` who holds the connections.
- Calculate `instances × pool` for the maximum of autoscaling, including the overlap during a deploy.
- On shutdown, stop accepting requests, finish running ones, and then close the pool.

## Common mistakes

- Creating a pool per request.
- Returning ORM entities straight to the client, exposing new columns automatically.
- `synchronize: true` in production. It alters your tables on startup.

## Advantages and disadvantages

**Advantages**

- **ORM**: fast CRUD, typed results, migrations, less repetition.
- **Pool**: no connection setup per query, and the database is protected from too many clients.

**Disadvantages**

- **ORM**: hides queries, makes N+1 easy, and is awkward for complex reports.
- **Pool**: one more limit to size and watch, with confusing symptoms when it is empty.

## When to use it, and when not

**Use it when**

- **ORM or query builder**: most applications. Use plain SQL for the hard queries.
- **Pool**: always, in any long-running service.

**Avoid it when**

- An ORM as a reason not to learn SQL.
- A pool per request, or per module.
- A large in-process pool in serverless functions: use an external pooler.

## Interview questions

**Why might a larger pool be slower?** More active queries than cores means contention for CPU, locks and memory. A short queue in front of a fast database beats a crowd inside a slow one.

**Pool of 10, queries of 5 ms. Maximum throughput?** 10 / 0.005 = 2,000 queries per second. This is Little's Law.

## Exercises

1. Write middleware that warns when a request makes more than 10 queries.
2. Each request holds a connection for 50 ms. You need 400 requests per second. What pool size in total?

<details><summary>Answers</summary>

1. Use `AsyncLocalStorage` for a per-request counter that the query wrapper increments.
2. 400 × 0.05 = 20 in constant use, plus headroom for peaks.
</details>

## Summary

Use an ORM for routine work and read the SQL it produces. Find N+1 by counting queries per request, and fix it with joins or an `IN` query. Keep pools small, return connections quickly, never ask for a second one while holding the first, and calculate the total over all instances.

## Quiz

1. What is N+1?
2. What does a pool save?
3. Why might a bigger pool be slower?
4. What is the sign of pool exhaustion?
5. How many connections do 20 instances with pools of 20 use?

<details><summary>Quiz answers</summary>

1. One query for a list, then one more for every item.
2. Opening a new connection for each query.
3. Too many active queries compete for CPU, locks and memory.
4. All endpoints are slow while the database is idle.
5. Up to 400.

</details>

## Runnable code

- [code/pool.ts](code/pool.ts): A connection pool with a queue and timeouts, plus the self-deadlock that empties it

---

← [CAP and Consistency Models](../07-cap-and-consistency/) · [Schema Migrations](../09-migrations/) →
