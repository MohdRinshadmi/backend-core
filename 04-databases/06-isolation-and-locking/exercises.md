# Isolation Levels and Locking — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/concurrency.ts`. In the lost update, how many were sold and how much did the stock change?
2. Is `UPDATE x = x + 1` safe in Read Committed? Why?
3. Why does a version check not stop write skew?

## B. Build

4. Prevent "more than 5 active devices per user" under concurrency.
5. Fix a transfer that sometimes deadlocks.
6. Build edit protection for a form over HTTP.
7. In the script, what does `BEGIN IMMEDIATE` change?

## C. Reason

8. Two requests run "insert if not exists" for one email at the same time. Does Read Committed help?
9. 5,000 people want the last 10 concert tickets at the same second. Which approach?
10. Serializable makes 2% of transactions fail with 40001. Is something broken?
