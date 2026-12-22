# Outbox and Idempotent Consumers — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/outbox.ts`. Which of the two naive orders invents an event?
2. In the script the process dies at many different points. What is always true at the end?
3. Is "publish within the transaction, before COMMIT" correct?

## B. Build

4. Write an inbox for two consumers in one database.
5. Make "send an invoice by email" as safe as possible.
6. Clean up the outbox without hurting the system.
7. Let one broken event hold up only its own subject.

## C. Reason

8. The relay runs in all five instances of the API. What can happen?
9. Can the outbox be replaced by "every night we compare both systems"?
10. A consumer stores the event ID first and commits, then calculates. What happens in a crash in between?
