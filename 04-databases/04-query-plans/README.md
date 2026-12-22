# Topic 04 — Query Plans and Optimization

> SQL says what you want. The planner decides how. `EXPLAIN ANALYZE` shows what it chose and where the time went.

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

The planner is a **satnav**. You give the destination (SQL), and it chooses the route (the plan), using a map and traffic estimates (**statistics**).

With an old map, it confidently sends you down a closed road. `EXPLAIN` shows the planned route. `EXPLAIN ANALYZE` drives it and shows where you really stood in traffic.

If estimate and reality differ greatly, do not shout at the satnav. Update the map first.

## Reading a plan

```
EXPLAIN (ANALYZE, BUFFERS) SELECT … ;

Limit  (actual time=0.05..812.4 rows=20 loops=1)
  -> Sort  (actual time=812.3..812.3 rows=20 loops=1)
       Sort Method: external merge  Disk: 48 MB                  ← spilled to disk
       -> Nested Loop  (rows=100 …) (actual rows=480000 loops=1) ← estimate wrong by 4,800×
            -> Seq Scan on orders  (actual rows=480000)
                 Filter: status = 'open'
                 Rows Removed by Filter: 9520000                 ← read 10M to keep 480k
            -> Index Scan on customers  (actual time=0.001 rows=1 loops=480000)
                                                                 ← time × loops
```

Read from the innermost node outwards, and look for:

1. **Estimate far from actual.** The planner made its choice on bad information. Run `ANALYZE`, or add extended statistics for correlated columns.
2. **Many rows removed by a filter.** An index is missing.
3. **High `loops`.** Per-loop time looks tiny; multiply it.
4. **Sort or hash spilled to disk.** Raise `work_mem` for that query, or use an index that gives the order.

`EXPLAIN ANALYZE` **runs the statement**. Wrap an `UPDATE` or `DELETE` in a transaction and roll back.

## Scans and joins

| Scan | When |
|---|---|
| Sequential | Small table, or a large share of rows |
| Index | Few rows |
| Index-only | Every needed column is in the index |
| Bitmap | In between, or combining two indexes |

| Join | How | Best when |
|---|---|---|
| Nested loop | For each outer row, look up the inner | Outer side is small, inner is indexed |
| Hash | Build a hash of the smaller side | Large, unsorted, equality |
| Merge | Walk two sorted inputs together | Both already sorted |

A nested loop chosen because the planner expected 10 rows and got 500,000 is the classic "fast yesterday, dead today" query.

## A workflow

```
1. Find it    pg_stat_statements ORDER BY total_exec_time DESC
2. Explain it with production-sized data
3. Fix        index → rewrite → statistics → schema → cache
4. Check      same plan for other parameter values?
```

Sort by **total** time, not average. A 5 ms query run a million times costs more than a 10 s nightly report.

## Useful rewrites

- `SELECT *` → only the columns you need. Enables index-only scans.
- `WHERE id IN (SELECT …)` on large sets → `EXISTS`, when the planner does not already do it.
- `NOT IN (subquery)` → `NOT EXISTS`. `NOT IN` returns nothing if the subquery yields one NULL.
- `OR` across different columns → `UNION`.
- One million-row `UPDATE` → batches of a few thousand.

## In production

- Turn on `pg_stat_statements` from the first day, and `auto_explain` for slow queries.
- Set `statement_timeout`, so one bad query cannot take the whole server with it.
- Run `ANALYZE` after bulk loads and after major upgrades.
- Keep the plan of important queries with the date. "What did it look like before?" is the first question in an incident.

## Common mistakes

- Tuning against a laptop with 100 rows. Every plan is a sequential scan.
- Disabling planner features globally to fix one query.

## Advantages and disadvantages

**Advantages**

- Shows exactly where time goes, so you fix the real problem.
- The database chooses a new plan by itself as the data changes.

**Disadvantages**

- Plans look frightening at first.
- The same query may behave differently with other data or parameters.

## When to use it, and when not

**Use it when**

- A query is slow, or uses a large share of total database time.
- Before releasing a query on a large table.

**Avoid it when**

- Queries that are rare and fast enough.
- Guessing: do not add indexes or hints before reading the plan.

## Interview questions

**A query suddenly became slow with no code change. What do you check?** Plan change (statistics, data growth), locks (`pg_stat_activity`), table bloat, cold cache, and other load on the server.

**Why can the same query be fast for one customer and slow for another?** Skewed data. One has 10 rows and the other 2 million, and they suit different plans.

## Exercises

1. A plan shows `rows=1` estimated and `rows=90000` actual for `city = 'Paris' AND country = 'France'`. Why?
2. Rewrite `SELECT DISTINCT c.* FROM customers c JOIN orders o ON o.customer_id = c.id`.

<details><summary>Answers</summary>

1. The planner multiplies the two selectivities as if they were independent. `CREATE STATISTICS … (dependencies) ON city, country`.
2. `SELECT * FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)`. It does not create duplicates only to remove them.
</details>

## Summary

Find the queries with the highest total time, then read their plans from the inside out. Look for estimates far from reality, rows read only to be thrown away, high loop counts and spills to disk. Fix with an index, a rewrite or fresh statistics, and test with production-sized data.

## Quiz

1. What does `ANALYZE` add to `EXPLAIN`?
2. Sort slow queries by average or total time?
3. What does a wrong row estimate usually lead to?
4. What does `NOT IN` return if the list contains a NULL?
5. When is a sequential scan right?

<details><summary>Quiz answers</summary>

1. It runs the query and shows real times and row counts.
2. Total time.
3. A bad join or scan choice.
4. No rows.
5. For small tables, or when a large share of rows is needed.

</details>

## Runnable code

- [code/rewrites.ts](code/rewrites.ts): Four slow or wrong queries, their plans, and the rewritten versions measured on 200,000 rows

---

← [Indexing](../03-indexing/) · [Transactions and ACID](../05-transactions-and-acid/) →
