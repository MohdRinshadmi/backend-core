# Kafka and Event Logs — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/log.ts`. Why does group "search" see all messages, although "billing" has already read them?
2. What happens in the script to the fourth consumer of a group with three partitions?
3. 50,000 messages per second, and one consumer manages 4,000. How many partitions at least?

## B. Build

4. Add committing *before* processing to the script, and compare after a crash.
5. Make a consumer idempotent that adds amounts to a balance in a database.
6. Set a group back to the beginning after a bug has been fixed.
7. Write the handling of a faulty message.

## C. Reason

8. You increase partitions from 6 to 12. What happens to the order of existing keys?
9. Lag grows every day at noon and disappears in the evening. Do you need to act?
10. A new service needs all customers. Asking the customer service for a million records is too slow. What else?
