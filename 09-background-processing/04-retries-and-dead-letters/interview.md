# Retries and Dead Letters — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is exponential backoff?
2. What is a dead-letter queue?
3. Which errors should not be retried?

## Intermediate

4. How do retries in jobs differ from those in requests?
5. How do you treat 429?
6. A partner is down for an hour. What should your queue do?

## Advanced

7. How do you work through a full dead-letter queue?
8. How do you keep retries from multiplying the load?
9. How do you notice problems before jobs die?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The pause doubles after each failure, up to a cap, and with chance added so that not all come back at once.

**2.** A place for jobs that finally failed, with error and payload, for a person to decide about.

**3.** Those that will happen again: invalid data, missing rights, 4xx apart from 408 and 429.

**4.** Nobody is waiting, so they can stretch over hours instead of seconds, and an outage can be survived completely.

**5.** Put the job back by `Retry-After` without counting an attempt, and slow down the whole queue for that partner.

**6.** Pause after a few failures, test with one job regularly, and then start up slowly. No job should die because of it.

**7.** Group by cause, fix the cause, test one, send back slowly with the same ID, and throw away what is out of date with a record.

**8.** Retry in one layer only, pauses with jitter, a breaker per partner, and a limited speed when sending back.

**9.** From the share of jobs that need more than one attempt, the age of the oldest ready job, and the duration per type.

</details>
