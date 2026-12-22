# Topic 05 — Message Queues

> A queue keeps work until somebody is free to do it. Sender and receiver no longer need to be awake at the same time.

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

The **order rail in a restaurant kitchen**.

Waiters clip on slips (**messages**) and go back to the guests at once. A cook who has a free hand takes the next slip. The slip stays with them until the plate is ready, and only then is it thrown away (**ack**).

If a cook faints, someone puts their slip back on the rail (**visibility timeout**). Perhaps the steak was already in the pan, and a second one is made (**duplicate**). And if a slip says "grilled moonlight" (**poison message**), it goes to the manager after a few puzzled looks, and not round and round (**DLQ**).

## How it works

```
producer ──► [ m3 | m2 | m1 ] ──► worker A
                              ──► worker B      each message goes to ONE worker
```

1. A worker **receives** a message. The queue hides it from the others.
2. The worker does the job.
3. The worker **acknowledges** (ack). Only now is the message deleted.
4. If no ack arrives in time, because the worker died, the message becomes visible again and another worker gets it.

Step 4 is what makes queues reliable. It is also why **the same message can arrive twice**.

## Delivery guarantees

| Guarantee | Meaning | How |
|---|---|---|
| At most once | May be lost, never doubled | Ack before the work |
| **At least once** | Never lost, may be doubled | Ack after the work (normal) |
| Exactly once | Only as an *effect* | At least once + an **idempotent** handler |

No queue can deliver exactly once over an unreliable network. The worker may finish and die before its ack gets through. Your handler has to notice the repeat (Topic 08).

## Visibility timeout

How long a message stays hidden. Too short: a slow worker is still busy when a second one starts the same job. Too long: after a crash, the job waits for ages. Choose a few times the usual duration, and extend it while working on long jobs.

## Failing messages

```
fails → wait 1 s → again → wait 10 s → again → … → after 5 attempts → dead-letter queue
```

A **poison message** can never succeed, for instance because it contains invalid data. Without a limit it goes round for ever and blocks others. The **dead-letter queue** (DLQ) sets it aside for a person to look at. A DLQ without an alarm is a bin.

## Order

With several workers, order is lost: m2 may finish before m1. If order matters, give messages that belong together the same **group key** (SQS FIFO) or partition (Kafka, next topic). Then only those are handled one after another.

## Which product?

| | Strength |
|---|---|
| **RabbitMQ** | Flexible routing with exchanges, priorities |
| **Amazon SQS** | Nothing to operate, nearly unlimited |
| **Redis + BullMQ** | Simple for Node, delays and priorities |
| **Postgres + `SKIP LOCKED`** | No extra system, and jobs commit with your data |
| **Kafka** | Not a queue but a log (Topic 06) |

## In production

- Watch the **age of the oldest message**, not only the length. 10,000 messages may be fine. One that is an hour old is not.
- Put **IDs, not whole objects**, into messages, if the worker should use the current state. Put the data in if it should use the state of that moment.
- Limit how many messages a worker takes at once (**prefetch**). Otherwise one worker hoards a thousand while others are idle.
- On shutdown: take no new messages, finish the current ones, then stop.

## Common mistakes

- Acknowledging before the work is done.
- Handlers that do harm when repeated.
- Retrying at once and without limit.
- Huge messages. Put the file in object storage and send a link.
- Waiting for the result in the HTTP request. Then it is not asynchronous, only slower.

## Advantages and disadvantages

**Advantages**

- Sender and receiver are independent in time, and peaks are smoothed.
- Failed work is repeated automatically.
- More workers means more throughput, without changing the sender.

**Disadvantages**

- The result comes later, and the user must be told so.
- Duplicates and changed order must be handled.
- One more system to run and watch.

## When to use it, and when not

**Use it when**

- Emails, image processing, reports, calls to slow partners.
- Uneven load that must not hit the database directly.

**Avoid it when**

- The user needs the answer right now.
- Several independent systems need the same message: use a log or publish/subscribe.

## Interview questions

**A worker crashes in the middle of a job. What happens?** No ack arrives, the visibility timeout passes, and another worker gets the message. The half-finished work must not do harm.

**How does a queue help with load peaks?** It stores them. Workers continue at their own pace, and the database sees a steady load. If the peak never ends, you need more workers.

## Exercises

1. A job usually takes 20 s, at most 2 minutes. What visibility timeout do you choose?
2. 1,000 messages per minute arrive, and each takes 3 s. How many workers do you need?

<details><summary>Answers</summary>

1. About 3–5 minutes, or 1 minute with regular extension.
2. 1,000 × 3 / 60 = 50 busy at all times, so perhaps 65–70 for some headroom.
</details>

## Summary

A queue hands each message to one worker and deletes it only after the ack. If a worker dies, the message comes back, so delivery is at least once and handlers must be idempotent. Set a fitting visibility timeout, retry with growing pauses, send hopeless messages to a dead-letter queue, and watch the age of the oldest one.

## Quiz

1. When is a message deleted?
2. Why can a message arrive twice?
3. What is a dead-letter queue?
4. What is the most useful number to watch?
5. What is prefetch?

<details><summary>Quiz answers</summary>

1. After the worker has acknowledged it.
2. The worker may finish, but die before its ack arrives.
3. A place for messages that failed too many times.
4. The age of the oldest message.
5. How many messages a worker may take at once.

</details>

## Runnable code

- [code/queue.ts](code/queue.ts): A small broker with acks, visibility timeout, retries with backoff and a dead-letter queue

---

← [Service Communication and API Gateways](../04-service-communication/) · [Kafka and Event Logs](../06-kafka/) →
