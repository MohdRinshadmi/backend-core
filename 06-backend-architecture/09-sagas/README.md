# Topic 09 — Sagas

> A saga replaces one big transaction over several services with many small ones, and a way back for each.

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

**Planning a wedding** with separate providers.

You reserve the hall, then the band, then the caterer. Nobody can book all three "in one transaction". If the caterer cancels, you go back: call off the band, then the hall. You may lose a deposit: things do not return to exactly how they were (**compensation is not rollback**).

A sensible couple starts with what is hard to get and easily cancelled, and prints the invitations last, because nobody can un-send them (**the pivot**).

And they keep a notebook of what has been arranged. If one of them falls ill, the other can continue from it (**stored state**).

## The problem

Booking a trip means a flight, a hotel and a payment, in three services with three databases. No transaction covers them all. If the hotel is full after the flight is booked, something must undo the flight.

## The idea

```
step:          reserve stock ─► charge card ─► book delivery ─► done
compensation:  release stock ◄─ refund      ◄─ (failed)
```

Each step is a local transaction. Each has a **compensation**, which is run in reverse order when a later step fails.

A compensation is not a rollback. The charge did happen, and the customer may see both booking and refund on their statement. It is a new action that makes up for the old one, as in everyday life.

## Three kinds of step

| Kind | Meaning | Example |
|---|---|---|
| Compensatable | Can be made up for | Reserve stock |
| **Pivot** | The point of no return | Charge the card, hand over the parcel |
| Repeatable | After the pivot; must succeed in the end | Send confirmation, write invoice |

**Order the steps by this:** first whatever often fails and is easily undone, then the pivot, then whatever can be repeated until it works. Put what cannot be undone (an email, an open door) last.

## Orchestrator

A process that stores its state and controls the steps:

```ts
const steps = [
  { name: "stock",    run: reserve, undo: release },
  { name: "payment",  run: charge,  undo: refund },
  { name: "delivery", run: book,    undo: cancel },
];
```

1. **Save the state before and after every step** in a table. After a crash, it continues there.
2. Every action gets a fixed key, such as `saga_42:payment`, so that repeating it does nothing new.
3. Distinguish "**definitely failed**" (card declined → go back) from "**unknown**" (timeout → ask or repeat). Compensating because of a timeout, while the charge actually went through, must work too.

Compensations may fail as well. They are repeated until they succeed. After many attempts a person has to look at it.

## No isolation

While a saga runs, others can see the in-between states. Protection:

- **Intermediate status**: the order is `pending`, and only at the end `confirmed`. Nobody ships a pending order.
- **Reserve** instead of taking at once: `available 10, reserved 1`.
- **Check again** before the pivot: is the price still the same?

## In production

- Store every saga with status, step, last error and time. Support will ask for exactly this.
- Give each saga a **time limit**. One that has been waiting for three days is an error.
- Raise an alarm for sagas that are stuck in compensation.
- Ready-made tools take over storing and repeating: **Temporal**, AWS Step Functions, Camunda. From about the third saga they are worth it.

## Common mistakes

- Keeping the state only in memory.
- Actions without idempotency keys. The restart then charges twice.
- Forgetting the compensation for the step that *failed* with a timeout. It may have taken effect.
- A saga over things that belong in one service. First ask whether the border is in the right place.

## Advantages and disadvantages

**Advantages**

- Processes over several services, without locks held across them.
- Each service stays available and keeps its own database.
- The state of every process can be seen.

**Disadvantages**

- In-between states are visible.
- Each step needs a compensation, and that must be thought through with the business.
- Many more cases to test.

## When to use it, and when not

**Use it when**

- A business process covers several services or outside partners.

**Avoid it when**

- All the data lies in one database: use a transaction.
- Steps that cannot be undone and may still fail: rethink the order.

## Interview questions

**Saga or 2PC?** 2PC is atomic, but locks and blocks, and hardly any outside service takes part. A saga is available and works with everyone, but shows in-between states.

**What if a compensation fails?** Repeat it with pauses, as it must be idempotent. After a limit, raise an alarm and solve it by hand.

## Exercises

1. Put in order: send confirmation; charge card; reserve seat; create ticket.
2. The payment service does not answer. Can you compensate immediately?

<details><summary>Answers</summary>

1. Reserve seat, charge card (pivot), create ticket, send confirmation.
2. Only with a "refund, if charged" that also works if no charge exists and stops a late one. Otherwise first find out the state by its key.
</details>

## Summary

A saga divides a process into local transactions and makes up for completed ones in reverse order when a step fails. Store the state before and after each step, give every action a fixed key, and tell "failed" from "unknown". Put risky, undoable steps first and irreversible ones last. Hide in-between states behind a status.

## Quiz

1. What does a saga do when a step fails?
2. Why is a compensation not a rollback?
3. What is the pivot?
4. Why does every action need a key?
5. Which property of ACID is missing in a saga?

<details><summary>Quiz answers</summary>

1. It runs the compensations of the completed steps in reverse order.
2. The original action really happened and was visible. The compensation is a new action.
3. The step after which there is no way back, only forward.
4. So that repeating it after a crash has no second effect.
5. Isolation.

</details>

## Runnable code

- [code/saga.ts](code/saga.ts): A stored orchestrator that goes forward, goes back, and survives a crash at every single point

---

← [Outbox and Idempotent Consumers](../08-outbox-and-idempotent-consumers/) · [CQRS](../10-cqrs/) →
