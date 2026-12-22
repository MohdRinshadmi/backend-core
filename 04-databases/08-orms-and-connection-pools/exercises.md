# ORMs, N+1 and Connection Pools — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/pool.ts`. Why do 50 queries of 20 ms take about 200 ms with five connections?
2. What happens in the nested case, and why does the timeout matter?
3. Pool of 10, queries of 5 ms. What is the maximum per second?

## B. Build

4. Count queries per request and warn above 10.
5. Fix: `for (const u of users) u.posts = await db.posts.where({ userId: u.id })`.
6. Add a maximum lifetime to the script's pool.
7. Write a test that fails when an endpoint gets an N+1.

## C. Reason

8. A post has 10 tags and 20 comments. You join both. How many rows come back for one post?
9. A deploy doubles the instances for a minute, and the database refuses connections. Why?
10. Each request holds a connection for 300 ms, of which 250 ms is a call to a payment API. What do you change?
