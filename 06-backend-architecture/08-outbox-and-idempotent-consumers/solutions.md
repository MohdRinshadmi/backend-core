# Outbox and Idempotent Consumers — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Publishing first. If saving fails afterwards, others have heard of an order that does not exist.

**2.** Every saved order gives exactly ten points. Some events were published twice.

**3.** No. The event goes out at once. If the COMMIT fails, it cannot be taken back.

## B. Build

**4.** Primary key `(consumer, event_id)`, so that each consumer remembers for itself.

**5.** Create the invoice row with `UNIQUE (order_id)`. A job sends it, passes the event ID to the provider as an idempotency key, and stores `sent_at`. Without such a key, a rare repeat is the better mistake.

**6.** Delete sent rows older than a few days in batches, or use daily partitions and drop old ones.

**7.** Mark the subject as blocked, skip its further events, go on with others, and retry with growing pauses.

## C. Reason

**8.** Events are published several times and in the wrong order. Let one lead through an advisory lock, or use `SKIP LOCKED` and give up the order.

**9.** As an additional safety net, yes. As the only method, the error remains for up to a day.

**10.** The repeat is ignored, though the effect is missing. Both must be in one transaction.
