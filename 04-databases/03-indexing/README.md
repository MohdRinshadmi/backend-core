# Topic 03 — Indexing

> An index is a sorted copy of some columns that lets the database find rows without reading the whole table. It is the biggest performance lever you have.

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

An index is the **index at the back of a book**.

Without it, finding "photosynthesis" means reading all 800 pages (a full scan). With it, you go to P, find the entry, and turn to page 412.

- A **composite index** is a phone book: sorted by surname, then first name. It is excellent for "Smith, Anna" and no use for "everyone called Anna".
- A **covering index** already contains the answer, so you never turn to the page.
- And each time the book changes, someone has to update every index. That is the cost of writes.

## How a B-tree works

```
                 [ 40 | 80 ]
           ┌─────────┼─────────┐
       [10|25]    [50|65]    [90|95]
        │  │  │    │  │  │    │  │  │
      leaf pages, sorted and linked: …38 39 40 41… → pointers to rows
```

Each page holds hundreds of keys, so the tree is very shallow. A billion rows need around four to five levels. Sorted leaves mean one structure serves `=`, `<`, `>`, `BETWEEN`, `ORDER BY` and prefix `LIKE 'abc%'`.

## Composite indexes: order matters

An index on `(customer_id, status, created_at)` is like a phone book sorted by surname, then first name.

| Query | Uses it? |
|---|---|
| `customer_id = 7` | yes |
| `customer_id = 7 AND status = 'open'` | yes |
| `customer_id = 7 AND status = 'open' ORDER BY created_at` | yes, and no sort is needed |
| `status = 'open'` | poorly: the leading column is missing |
| `customer_id = 7 AND created_at > x` | finds the customer, then filters |

**Rule: equality columns first, then the sort or range column.** After a range condition, later columns can no longer narrow the search.

## Special indexes

```sql
CREATE INDEX ON orders (customer_id) INCLUDE (total_minor);        -- covering: no visit to the table
CREATE INDEX ON jobs (run_at) WHERE status = 'pending';            -- partial: small and hot
CREATE INDEX ON users (lower(email));                              -- expression
CREATE INDEX ON docs USING gin (body jsonb_path_ops);              -- inside JSON, arrays, text
CREATE INDEX ON logs USING brin (created_at);                      -- tiny, for append-only data
```

## Why your index is not used

- A function on the column: `WHERE date(created_at) = …`. Rewrite it as a range: `created_at >= '2026-01-31' AND created_at < '2026-02-01'`.
- A leading wildcard: `LIKE '%son'`. Use a trigram index.
- A type mismatch that casts the column.
- **Low selectivity.** If 60% of rows match, reading the whole table really is faster. The planner is right.
- Stale statistics. Run `ANALYZE`.

## The cost

Every index is updated on writes, takes disk and memory, and slows bulk loads. Remove unused ones (`pg_stat_user_indexes`, `idx_scan = 0`, after checking replicas too).

In production always use `CREATE INDEX CONCURRENTLY`. The plain form blocks writes to the table while it builds.

## In production

- Before adding an index, look at the plan with production-sized data. Afterwards, check that the index is really used.
- Review unused and duplicate indexes a few times a year.
- Watch free disk space and replication lag while building a large index.
- Rebuild a bloated index with `REINDEX CONCURRENTLY`.

## Common mistakes

- One single-column index for each column, where one composite index was needed.
- The range column before the equality columns.
- No index on foreign keys, so deleting a parent scans the child table.
- Testing with 100 rows, where a scan always wins.

## Advantages and disadvantages

**Advantages**

- Turns reading millions of rows into reading a handful.
- One sorted structure serves equality, ranges, sorting and prefixes.

**Disadvantages**

- Every insert, update and delete has more work.
- Takes disk space and memory.
- Too many similar indexes make plans and maintenance harder.

## When to use it, and when not

**Use it when**

- Columns in `WHERE`, `JOIN` and `ORDER BY` of frequent queries.
- Foreign key columns.

**Avoid it when**

- Tiny tables, where a scan is already instant.
- Columns where most rows share one value, unless a partial index fits.
- "Just in case". Create one for a query you can show.

## Interview questions

**Is an index on `(a)` needed alongside `(a, b)`?** Usually not. The composite serves `a` alone.

**Why not index every column?** Write cost and space, and the planner normally uses one index per table per query, so single-column indexes combine poorly.

## Exercises

1. Run the code. Explain each plan.
2. Index this: `WHERE tenant_id = ? AND status IN ('a','b') AND created_at > ? ORDER BY created_at DESC LIMIT 20`.

<details><summary>Answers</summary>

1. `SCAN` reads everything. `SEARCH` uses the tree. `COVERING INDEX` never touches the table.
2. `(tenant_id, created_at DESC)`, filtering on status while walking in order, works well when those statuses are common. With `status` in the middle, rows come out sorted per status and need merging.
</details>

## Summary

A B-tree index keeps chosen columns sorted so that the database can jump to the right rows. In composite indexes put equality columns first, then the sort or range column. Functions, leading wildcards and low selectivity stop an index from helping. Each one costs writes, so remove those nobody uses.

## Quiz

1. Which columns come first in a composite index?
2. Does an index on `(a, b)` help `WHERE b = 1`?
3. What is a covering index?
4. Why might the planner ignore a good index?
5. How do you create an index on a live Postgres table?

<details><summary>Quiz answers</summary>

1. Those compared with equality.
2. Hardly: the leading column is missing.
3. One that contains every column the query needs.
4. Too many rows match, so a full scan is cheaper.
5. `CREATE INDEX CONCURRENTLY`.

</details>

## Runnable code

- [code/indexes.ts](code/indexes.ts): The planner changes its mind as indexes are added, and inserts show what they cost

---

← [SQL vs NoSQL](../02-sql-vs-nosql/) · [Query Plans and Optimization](../04-query-plans/) →
