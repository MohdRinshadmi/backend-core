# Transactions and ACID — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/transfer.ts`. What is the total after the crash, with and without a transaction?
2. Which letter is broken: a power cut loses an order the user saw confirmed?
3. You roll back an insert, and the next row has ID 12 instead of 11. Is this a bug?

## B. Build

4. Write a transfer that cannot overdraw without reading the balance first.
5. Import 100,000 rows. Compare one transaction per row with one per 1,000 rows.
6. In the script, what does the `transfers` table add?
7. Add a wrapper that supports nested calls.

## C. Reason

8. An order is saved, then an email is sent, then COMMIT fails. What went wrong in the design?
9. A request opens a transaction and calls a payment API that takes 30 s today. What do users see?
10. Is one `UPDATE` of a million rows atomic without BEGIN?
