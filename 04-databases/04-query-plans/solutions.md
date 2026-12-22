# Query Plans and Optimization — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Read plans

**1.** About 0.03 ms × 200,000 = 6 seconds.

**2.** Add an index on the filtered column. Five million rows are read to keep ten.

**3.** One order has a NULL customer. `x NOT IN (1, NULL)` is never true, because `x = NULL` is unknown.

## B. Build

**4.** `WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = users.id)`. It stops at the first match.

**5.**

```sql
SELECT DISTINCT ON (customer_id) * FROM orders ORDER BY customer_id, created_at DESC;
-- with an index on (customer_id, created_at DESC)
```
For few customers with many orders each, a `LATERAL` join with `LIMIT 1` is faster.

**6.** The plan uses `by_kind`, which matches 98% of rows, and each is then checked for the user. It is far slower than `by_user`.

**7.** Loop: `DELETE … WHERE id IN (SELECT id … LIMIT 5000)`, commit, short pause. With partitions, simply drop the old one.

## C. Reason

**8.** Whether that customer has far more rows, and whether a generic plan is used. Look at the plan with that customer's ID.

**9.** Statistics still describe the small table, so the planner expects few rows and picks nested loops. Run `ANALYZE` after big imports.

**10.** The first: 10,000 seconds a day, against 30.
