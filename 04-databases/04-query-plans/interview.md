# Query Plans and Optimization — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does `EXPLAIN` do?
2. What is a sequential scan?
3. How do you find slow queries?

## Intermediate

4. Explain nested loop, hash and merge join.
5. Why is the estimate important?
6. `EXISTS` or `IN`?

## Advanced

7. A query became slow with no code change. How do you proceed?
8. What is the trouble with generic plans?
9. How do you keep performance from getting worse over time?

---

## Answer sketches

<details><summary>Show</summary>

**1.** It shows how the database intends to run a query. With `ANALYZE` it also runs it and shows real numbers.

**2.** Reading the whole table.

**3.** With `pg_stat_statements` or the slow query log.

**4.** Look up each row in turn; build a hash table of one side; walk two sorted sides together.

**5.** The planner compares costs using it. A wrong estimate leads to a wrong plan.

**6.** For plain `IN`, modern planners usually treat both alike. `NOT IN` differs because of NULL, so prefer `NOT EXISTS`.

**7.** Compare the plan with the old one, then check statistics, data growth, locks, bloat, cache and server load.

**8.** They ignore the parameter's value, which hurts with skewed data. Use `plan_cache_mode = force_custom_plan` for that query.

**9.** Track total time per query fingerprint, alert on changes, and test plans on production-sized data before release.

</details>
