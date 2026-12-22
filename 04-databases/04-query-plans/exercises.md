# Query Plans and Optimization — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Read plans

1. A node shows `actual time=0.02..0.03 rows=1 loops=200000`. How much time is that?
2. `Seq Scan (rows=10) … Rows Removed by Filter: 5000000`. What do you do?
3. Run `code/rewrites.ts`. Why does `NOT IN` return nothing?

## B. Build

4. Rewrite: `SELECT * FROM users WHERE (SELECT count(*) FROM orders o WHERE o.user_id = users.id) > 0`.
5. "Latest order per customer" without a query per customer, in Postgres.
6. In the script, force the wrong index. How much slower is it?
7. Delete 10 million old rows without hurting the system.

## C. Reason

8. A query takes 3 ms for most customers and 20 s for one. What do you check?
9. A report was fast yesterday. After a bulk import it takes an hour. Why?
10. A 2 ms query is called 5 million times a day, and a report takes 30 s once. Which first?
