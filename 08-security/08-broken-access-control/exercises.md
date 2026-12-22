# Broken Access Control — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/access.ts`. How many lines of difference are there between the careless and the strict version of `PATCH /orders/:id`?
2. After the careless run, Bob is an admin. Through which request?
3. Why does `GET /admin/debug` answer with 403 even for `root`?

## B. Build

4. Add `GET /orders` (list) and `DELETE /orders/:id`, with rows in the table.
5. Write a test that fails if a route has no row in the table.
6. Add tenants: each user belongs to a company, and admins see only their own.
7. Add "share with": Ada lets Bob read order 1, but not change it.

## C. Reason

8. Support staff have to be able to see customers' orders. How do you solve that without a hole?
9. The API gateway checks roles. Why is that not enough?
10. You find out that `/invoices/:id` was open for a year. What do you do?
