# Topic 08 — Outbox and Idempotent Consumers

> You cannot write to a database and a broker in one step. The outbox makes one write out of two, and the receiver learns to live with repeats.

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

You move out of a flat and must **hand in the keys and send a letter to the landlord**.

If you hand in the keys first and are then run over, the letter never arrives. If you send the letter first and then stay after all, the landlord has been misinformed.

The **outbox**: you put the finished letter on the hall table *in the same moment* as you decide, next to the signed contract. Someone comes by every day, takes whatever lies there to the post, and crosses it off a list. If they cannot remember whether a letter was posted, they post it again.

The landlord sees the **letter's number**, says "I have this one already", and puts it aside.

## The dual write problem

```ts
await db.insertOrder(order);
await broker.publish("OrderPlaced", order);    // ← the process dies just before this line
```

The order exists, and nobody hears of it. In the opposite order, others hear of an order that was never saved. No `try/catch` helps, because after a power cut no code runs. And publishing inside the transaction does not help either: the event may go out, and then the COMMIT fails.

## Transactional outbox

Write the event into a **table in the same database**, in the same transaction:

```sql
BEGIN;
INSERT INTO orders …;
INSERT INTO outbox (id, type, subject, payload) VALUES …;
COMMIT;                                  -- both or neither
```

A separate process, the **relay**, reads the table and publishes:

```
relay: read unsent rows in order → publish → mark as sent
                                          ↑ if it dies here, it publishes again after a restart
```

So the outbox never loses an event, but it may send one twice: **at least once**.

Two ways to build the relay:

| | Polling | Reading the database log (CDC) |
|---|---|---|
| How | `SELECT … WHERE sent_at IS NULL ORDER BY id` | Debezium reads the log of the `outbox` table |
| Delay | The polling interval | Milliseconds |
| Effort | Minutes | One more system |

Start with polling every second.

## Idempotent consumers

The receiver must recognise repeats. Three ways, the simplest first:

1. **The effect is repeatable by nature.** "Set the status to paid" may run twice. "Add 10 points" may not.
2. **A unique constraint** on a business key: one invoice per order.
3. **An inbox table**: store the event ID in the same transaction as the effect.

```sql
BEGIN;
INSERT INTO processed_events (consumer, event_id) VALUES ('loyalty', $1) ON CONFLICT DO NOTHING;
-- 0 rows? Seen before: COMMIT and acknowledge, do nothing
UPDATE loyalty SET points = points + 10 WHERE customer_id = $2;
COMMIT;
```

The two must be in **one** transaction. If the ID is stored first and the process then dies, the effect is lost for good.

## Effects outside the database

An email or a payment at a provider cannot be in your transaction. Pass the event ID as an **idempotency key**, if the provider supports one. Otherwise you must choose: rather twice, or rather not at all? A reminder may come twice. A payout must not.

## In production

- Delete or archive sent rows, or the table grows for ever. Keep the inbox at least as long as a message can possibly be repeated.
- Several relays at once break the order. Let only one run (advisory lock), or divide by key.
- In Postgres, IDs from a sequence are not assigned in commit order. A relay that remembers only "the last ID" can skip rows. Mark rows as sent instead.
- Watch the **age of the oldest unsent row**.

## Common mistakes

- `publish()` after COMMIT, "because it nearly always works".
- The inbox entry in a separate transaction.
- Using the broker's message ID for recognising repeats. If the relay sends twice, there are two IDs. Use the ID of the event.
- The receiver's clean-up deletes IDs after an hour, but dead letters are sent again after a week.

## Advantages and disadvantages

**Advantages**

- No event is lost, and none is invented, even in a crash.
- Needs only your existing database.
- Continues to work when the broker is down: events simply wait.

**Disadvantages**

- Events arrive a little later.
- A relay and some cleaning-up must be run.
- Receivers must recognise repeats.

## When to use it, and when not

**Use it when**

- Every time a change in the database must lead to an event, job or webhook.

**Avoid it when**

- Events whose loss does not matter, such as page view statistics.
- The queue lies in the same database: then one transaction is enough.

## Interview questions

**Why not a distributed transaction (2PC)?** Many brokers do not support it, it is slow, and it blocks if the coordinator fails.

**Does the outbox give exactly-once delivery?** No: at least once. With an idempotent receiver, the *effect* happens exactly once.

## Exercises

1. Which are repeatable by nature: `SET status = 'paid'`; `points = points + 10`; `DELETE … WHERE id = 7`; `INSERT` with a generated ID?
2. Why does the relay publish first and mark afterwards?

<details><summary>Answers</summary>

1. The first and the third.
2. In the opposite order, a crash would lose the event. A repeat can be handled, a loss cannot.
</details>

## Summary

Writing to a database and a broker separately sooner or later loses or invents events. Store the event in an outbox table within the same transaction, and let a relay publish it. That gives at-least-once delivery. The receiver stores the event ID together with its effect, so that repeats change nothing.

## Quiz

1. What is the dual write problem?
2. What makes the outbox safe?
3. Which guarantee does the outbox give?
4. Where must the receiver store the event ID?
5. Which number tells you that the relay is stuck?

<details><summary>Quiz answers</summary>

1. Two systems are written one after the other, and a crash in between leaves them different.
2. Data and event are saved in the same transaction.
3. At least once.
4. In the same transaction as the effect.
5. The age of the oldest unsent event.

</details>

## Runnable code

- [code/outbox.ts](code/outbox.ts): Dual writes that lose and invent events, then outbox and inbox that survive a crash at every point

---

← [Event-Driven Architecture](../07-event-driven-architecture/) · [Sagas](../09-sagas/) →
