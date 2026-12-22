# Keeping the Index in Sync — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/sync.ts`. Why are so many writes refused, and why is that good?
2. In which two situations does a careless write leave an old state in the index for ever?
3. Why does the rebuild not need a pause for writing?

## B. Build

4. Combine several lines for the same product into one write. How many writes does that save?
5. Let the script copy from v1 rather than from the database. Show an error that is then carried over.
6. Write the nightly comparison with two sorted cursors, without loading everything into memory.
7. A document contains the name of the brand. Write the trigger or code that updates all affected products after renaming.

## C. Reason

8. The outbox grows, and the worker only reports 400 for a single document. What has happened, and how should it behave?
9. A colleague proposes switching off the outbox, since the nightly comparison repairs everything anyway. What do you say?
10. The search shows an article as available that has been sold out for 10 seconds. Is that an error?
