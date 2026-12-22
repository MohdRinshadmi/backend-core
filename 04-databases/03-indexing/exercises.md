# Indexing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Predict, then check

1. With an index on `(country, city, age)`, which queries can search with it: `country='IN'`; `city='Kochi'`; `country='IN' AND age=30`; `country='IN' AND city='Kochi' AND age>30`?
2. Run `code/indexes.ts`. Why does the index on `(customer_id)` alone still sort?
3. What did the two indexes cost on 50,000 inserts?

## B. Build

4. Make `WHERE date(created_at) = '2026-01-31'` use an index.
5. A `jobs` table has 50 million finished rows and 200 pending ones. Index "next pending job".
6. In the script, put `created_at` before `status` in the index. What changes?
7. Find redundant indexes: `(a)`, `(a, b)`, `(b)`, `(a, b, c)`, `UNIQUE (a)`.

## C. Reason

8. You add an index on `gender` with three values, and nothing gets faster. Why?
9. Deleting a customer takes 40 seconds, though `customers` is small. Why?
10. A random UUIDv4 primary key slows inserts as the table grows. Why?
