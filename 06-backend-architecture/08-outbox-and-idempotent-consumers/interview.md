# Outbox and Idempotent Consumers — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the transactional outbox pattern?
2. What is an idempotent consumer?
3. Why not simply publish after saving?

## Intermediate

4. Polling or CDC for the relay?
5. How does a consumer recognise repeats?
6. How long do you keep processed IDs?

## Advanced

7. How do you keep the order of events?
8. Why is 2PC rarely used between database and broker?
9. How do you handle an outside effect without idempotency key?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Saving events in a table within the same transaction as the data, with a separate process publishing them.

**2.** A receiver for which processing the same message twice has the same effect as once.

**3.** A crash in between would lose the event.

**4.** Polling is simple, with a small delay and some load. CDC is quick, and needs another system.

**5.** By the event ID in an inbox table, a unique business key, or a sequence number.

**6.** Longer than a message can come back, including replays from dead letters and the log's retention.

**7.** One active relay, publishing in table order, the subject as key, and care with sequences, whose numbers do not follow the commit order.

**8.** Lack of support, locks held during the second phase, and blocking if the coordinator fails.

**9.** Record the intention, do it, record the result. After a crash in between, ask the other system for the state, or decide for "at most once" or "at least once" according to the damage.

</details>
