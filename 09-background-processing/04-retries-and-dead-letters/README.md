# Topic 04 — Retries and Dead Letters

> Every job will fail some day. What matters is whether it recovers by itself, or whether somebody finds out.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

A **postman with a parcel**.

Nobody at home: they come again tomorrow, not every five minutes (**backoff**). After some attempts the parcel goes to the depot, with a note saying why (**dead-letter queue**).

If the address does not exist, coming again is pointless. It goes to the depot immediately (**permanent error**).

If a whole street is closed, the postman does not ring at each house to find out. They leave the street out for today and look again tomorrow (**pausing the queue**).

And a depot that nobody ever clears is only a slower way of losing parcels (**DLQ without an alarm**).

## Retries in a job are different

In a web request, somebody is waiting. You have perhaps two seconds and two attempts (Module 07, Topic 09). A job has **hours**. That is its greatest strength, and most configurations give it away.

`5 attempts, starting with 1 s` sounds patient. With pauses of 1, 2, 4 and 8 seconds, everything is over after 15 seconds at most. From the script: a partner is down for one hour, and 900 jobs arrive.

| Policy | Calls | Dead | Last one done after the outage |
|---|---|---|---|
| 5 attempts, at once | 4,500 | **900** | – |
| 5 attempts, from 1 s | 4,499 | **899** | – |
| 15 attempts, pauses up to 1 h | 8,752 | 0 | 57 min |
| The same, but the queue pauses | 1,024 | 0 | under a minute |

So first decide **how long an outage the job should survive**, and then calculate attempts and pauses from that. For mails and webhooks a day is sensible. For "your taxi is here" it is two minutes, after which the job should be thrown away.

```ts
const pause = (attempt: number) => Math.random() * Math.min(3600, 10 * 2 ** (attempt - 1));   // seconds, full jitter
```

## Pausing the queue

If the partner is down, *all* jobs fail. Each single one learns that for itself, again and again, and uses up attempts through no fault of its own.

Better: after five failures in a row, pause the queue, and every 30 seconds send **one** job as a trial. If it succeeds, carry on. This is the circuit breaker from Module 07, Topic 10, with one advantage: the jobs simply wait. Nobody receives an error.

Pause per partner, not globally. So use one queue per partner, or a check at the beginning of the handler.

## What kind of error?

| Error | Decision | Attempt counts? |
|---|---|---|
| Timeout, connection lost, 5xx | Retry with a growing pause | yes |
| **429**, or our own limit reached | Later, after `Retry-After` | **no** |
| 400, 401, 404, 422 | Dead at once | – |
| Invalid payload, unknown type | Dead at once | – |
| Not needed any more (order cancelled) | Done, with a note | – |
| Anything unknown, such as a `TypeError` | Retry, limited | yes |

Why repeat our own bug? Because the repaired version may be deployed before the attempts run out. Then the job heals by itself.

404 deserves a second look. If the record is missing because the job was queued before the commit, the cause is not the job but the place where it is added (Topic 02).

## The dead-letter queue

A job that has used up its attempts is stored with **everything needed to understand it**: type, payload, all errors with times, version of the code, trace ID. It is not deleted.

Then comes the important part: **somebody has to look**. An alarm at the first dead letter for important types, at an unusual number for others.

Don't work through them one by one. **Group them by cause.** In the script, 243 dead letters have two causes: 240 times a field renamed in a deploy, 3 times a rejected invoice.

For every group there are three answers:

1. **Send back** after the cause is fixed (*redrive*).
2. **Repair and send back**, if the payload is wrong.
3. **Throw away**, deliberately and with a record, because nobody needs it any more.

## Sending back safely

- One cause at a time, and **slowly**: 60 per minute, not 4,000 at once. Otherwise the partner that has just recovered goes down again.
- Keep the **original job ID**, so that idempotency keys still recognise work already done.
- First ask: does it still make sense? "Your table is reserved for tonight" from last Tuesday does not.
- Try it with one job first.

## In production

- Set limits in **time**, not only in number: "give up after 24 h" is easier to understand than "after 13 attempts".
- Count per type: attempts, failures, dead letters. Watch how many jobs *need* a second attempt. If that rises from 1% to 10%, something is wrong, long before the first one dies.
- Write `attempt 3 of 8` in the log. Report to the error tracker only on the last attempt, or every brief fault wakes somebody.
- Give every handler a timeout. A job that hangs does not fail, so it is not repeated either.

## Common mistakes

- One policy for everything. A password reset and a nightly statistic have different deadlines.
- `catch (e) { log(e) }` in the handler. The job then counts as successful.
- Retries in the HTTP client *and* in the job: 3 × 8 = 24 calls.
- Deleting the DLQ because "it is always full".
- Retrying a job with five steps, of which three were successful. Divide it (Topic 08).

## Advantages and disadvantages

**Advantages**

- Outages of partners heal by themselves.
- Permanent errors do not block anything.
- Nothing disappears silently.

**Disadvantages**

- Every handler has to be repeatable.
- Dead letters need somebody to look after them.
- Long retry windows mean that effects can come very late.

## When to use it, and when not

**Use it when**

- Retries over hours: side effects with partners, synchronisation, webhooks.
- A DLQ: wherever losing a job matters.

**Avoid it when**

- The job has a deadline. Then throw it away when that has passed.
- The user is waiting. Show the error instead.

## Interview questions

**How do you choose the number of attempts?** From the longest outage the job should survive, and from when its effect becomes worthless. Then I choose a capped exponential backoff that covers this time.

**What do you do with 5,000 dead letters?** Group them by error, find the cause of each group, fix it, try one job, and then send the rest back slowly. What is no longer useful I delete, with a record.

## Exercises

1. Pauses of 10 s, doubling, at most 1 h. After how many attempts have about four hours passed (without jitter)?
2. A handler receives 429 with `Retry-After: 120`. Does this count as a failed attempt?

<details><summary>Answers</summary>

1. 10 + 20 + 40 + … + 2,560 s are 9 pauses and about 85 minutes. Then 1 h each: about 12 pauses, so 13 attempts.
2. No. The job is fine and only comes at the wrong time. Put it back by 120 s without counting.
</details>

## Summary

Plan retries from the length of the outage you want to survive, with growing pauses, a cap and jitter. Distinguish temporary errors, permanent ones and "not now". If a partner is down, pause the queue rather than letting each job find out. What finally fails goes to a dead-letter queue with an alarm. There you group by cause, repair, and send back slowly with the same ID.

## Quiz

1. Why are five attempts starting with 1 s not enough?
2. Which error should not count as an attempt?
3. What does pausing the queue bring?
4. Why group dead letters?
5. Why keep the job ID when sending back?

<details><summary>Quiz answers</summary>

1. They are used up within 15 seconds at most. Most outages last longer.
2. 429, or any other "come back later".
3. Far fewer calls, no attempts used up, and a quick recovery.
4. Thousands of them usually have only a few causes.
5. So that idempotency keys recognise effects that already happened.

</details>

## Runnable code

- [code/retries.ts](code/retries.ts): A one-hour outage survived (or not) by four retry policies, a decision by kind of error, and repairing a dead-letter queue

---

← [BullMQ](../03-bullmq/) · [Long Jobs](../05-long-jobs/) →
