# Idempotency — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Classify

1. Idempotent or not: "set status to paid", "append a comment", "delete file", "send SMS", "upsert by email".
2. Is a GET that increases a view counter idempotent?
3. A user double-clicks "Pay". Which layers can stop a double charge?

## B. Build

4. Run the code. Change one of the three simultaneous requests to a different key. How many charges are there?
5. Write the client: create one key, then retry up to 4 times with backoff.
6. Delete keys older than 24 hours. What does a retry after 25 hours do?
7. Make a queue consumer idempotent.

## C. Reason

8. The process crashes after the payment provider charged the card, but before you saved it. What now?
9. Why must the key be scoped to the user?
10. Would a unique constraint on `(user_id, amount, date)` be enough?
