# Topic 07 — Event-Driven Architecture

> A service announces what has happened. It does not know, and does not care, who reacts.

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

A **village with a church bell**.

When there is a wedding, the bell rings. The baker hears it and puts more rolls in the oven. Children run to the church. The photographer comes. The bell-ringer knows none of them and rings **for nobody in particular**. If a flower seller moves to the village, they listen to the bell too, and nobody has to tell the bell-ringer.

The opposite would be a bell-ringer with a telephone list who calls everyone in turn, and cannot ring until the baker has picked up.

The price: if the rolls are missing, you have to ask around to find out who did not hear what.

## Commands and events

| | Command | Event |
|---|---|---|
| Says | "Do this" | "This has happened" |
| Name | `SendInvoice` | `OrderPlaced` (past tense) |
| Receivers | Exactly one | None, one or many |
| Can be refused | Yes | No, it is a fact |
| Who knows whom | Sender knows the receiver | Receiver knows the event |

That last line is the real change. If orders *calls* billing, email and statistics, then orders depends on all three. If orders publishes `OrderPlaced`, the direction is reversed. A fourth receiver needs no change to orders.

## What goes into an event?

```json
{
  "id": "evt_01J…",                    unique, for recognising repeats
  "type": "OrderPlaced",
  "version": 2,
  "occurred_at": "2026-01-31T09:30:00Z",
  "subject": "ord_42",                 key for order and partition
  "sequence": 7,                       position in the history of this order
  "trace_id": "4bf92f…",
  "data": { "customer_id": "cus_7", "total": 4999, "items": [ … ] }
}
```

Two styles for `data`:

- **Notification**: only the ID. Receivers call back for details. Small, always current, but the sender is flooded with questions and must be available.
- **State transfer**: everything receivers need. They work independently and can keep a copy. Larger, and fields are now a public contract.

Usually the second is better. Include what receivers need, but not private data they should not have.

**Publish facts, not database rows.** `OrderCancelled { reason }` has meaning. `orders row updated` forces each receiver to guess.

## Choreography and orchestration

```
Choreography:   OrderPlaced → payment reacts → PaymentReceived → warehouse reacts → …
Orchestration:  order process: "payment, do this" → "warehouse, do that"
```

| | Choreography | Orchestration |
|---|---|---|
| The process is | Spread over all participants | Written in one place |
| Coupling | Very low | The orchestrator knows everyone |
| Good for | Side effects, 2–3 steps | Processes with many steps and errors |
| Danger | Nobody knows the whole process | Too many rules collect in the centre |

Both can be mixed. Sagas (Topic 09) are processes with a way back.

## Living with "a bit later"

Receivers are behind by milliseconds, sometimes minutes. So:

- Tell users honestly: "Your order has been received", not "has been shipped".
- Expect events **twice** and **in the wrong order**. Use `id` against the first, `sequence` against the second.
- Never make a decision on a possibly old copy, if a mistake would be expensive.

## In production

- Keep a **catalogue**: which events exist, who publishes, who listens, with examples. AsyncAPI is a format for it.
- Change events only compatibly: add optional fields. For a break, publish old and new versions side by side for a while.
- Pass the trace ID through every event. Without it nobody can find out why a customer received an email.
- Watch **per receiver** how far it is behind, and its failed events.

## Common mistakes

- Events that are hidden commands: `InvoiceShouldBeSent`.
- Waiting for an answer event in an HTTP request. Then use a call.
- Circles: A reacts to B, and B to A.
- Publishing after saving, without an outbox. Sooner or later one of the two is missing (Topic 08).
- Turning everything into events. Within one module, a function call is better.

## Advantages and disadvantages

**Advantages**

- New receivers can be added without changing the sender.
- A failure in one receiver does not stop the others.
- Load is spread over time.

**Disadvantages**

- No single place shows the whole process.
- Data agrees only after some time.
- Events are contracts that are hard to change.

## When to use it, and when not

**Use it when**

- Several parts react to the same thing.
- Teams want to work independently.

**Avoid it when**

- You need an answer immediately.
- The process is short and lies within one module.

## Interview questions

**What are the disadvantages?** The process is no longer visible in one place, data is briefly inconsistent, and testing and debugging are harder.

**How can a new service get old events?** From a log that keeps them (Kafka), or with a one-time snapshot followed by live events.

## Exercises

1. Command or event: `UserRegistered`, `ResizeImage`, `PaymentFailed`, `NotifyCustomer`?
2. Which parts of placing an order can react to `OrderPlaced`, and which should not?

<details><summary>Answers</summary>

1. Event, command, event, command.
2. Email, statistics, loyalty points, recommendations: yes. Checking that the goods exist: rather before confirming, or as a saga with cancellation.
</details>

## Summary

Events state facts in the past tense, and receivers decide for themselves what to do. Put in what receivers need, with ID, version, sequence and trace ID. Let side effects follow by choreography, and run complicated processes with an orchestrator. Expect repeats, wrong order and delay, and document each event as a contract.

## Quiz

1. What distinguishes an event from a command?
2. Who knows whom with events?
3. What is choreography?
4. What is `sequence` in an event for?
5. How do you change an event format safely?

<details><summary>Quiz answers</summary>

1. An event states a fact for anyone. A command asks one receiver to act.
2. The receiver knows the event. The sender does not know its receivers.
3. Participants react to each other's events, without a central control.
4. Recognising wrong order and gaps.
5. Add optional fields only, or publish a new version alongside.

</details>

## Runnable code

- [code/events.ts](code/events.ts): New receivers without changing the sender, isolated failures, repeats and wrong order, and old event versions

---

← [Kafka and Event Logs](../06-kafka/) · [Outbox and Idempotent Consumers](../08-outbox-and-idempotent-consumers/) →
