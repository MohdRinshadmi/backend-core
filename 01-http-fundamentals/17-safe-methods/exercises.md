# Safe Methods — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Judge

1. Safe or not: viewing an invoice; downloading a file that raises a download counter; `GET /cart/add/9`; a search that is logged.
2. Check a project of yours: search the routes for GET handlers that write to the database. Which are acceptable?
3. Is `OPTIONS` cacheable?

## B. Build

4. Run the code. Add a page that links to `/cart/add/1` and let the crawler visit. What happens to the cart?
5. Turn a logout link into a safe one that still looks like a link.
6. Write middleware that refuses unsafe requests from other origins.
7. Send reads to a replica and writes to the primary, based on the method. When does this go wrong?

## C. Reason

8. Password-reset links have stopped working at one large company. Why?
9. A monitoring tool calls `GET /api/cleanup` every minute. Who is at fault?
10. Why does HTTP allow logging on GET if safe means "no change"?
