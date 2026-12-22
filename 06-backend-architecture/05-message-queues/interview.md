# Message Queues — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a message queue?
2. What is an acknowledgement?
3. Why use a queue?

## Intermediate

4. At least once, or exactly once?
5. What is a visibility timeout?
6. How do you treat a poison message?

## Advanced

7. Queue in the database or a broker?
8. How do you keep order and still process in parallel?
9. How do you scale workers automatically?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A store for messages that are handed to one worker each and processed later.

**2.** The worker's message that the job is done, after which the queue deletes it.

**3.** To separate sender and receiver, smooth peaks, and repeat failed work.

**4.** Brokers deliver at least once. Exactly one effect comes from an idempotent handler.

**5.** The time a received message stays hidden. After that, others may take it.

**6.** Limit the attempts, move it to a DLQ, raise an alarm.

**7.** The database: atomic with your data, no new system, fine for thousands of jobs per second with care. A broker: more throughput, routing, and no load on the database.

**8.** Group by key. Each group in order, many groups at the same time.

**9.** By backlog divided by processing speed, or the age of the oldest message, and not by CPU. Watch that the database can carry the extra workers.

</details>
