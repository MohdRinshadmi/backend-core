# Topic 10 — CQRS

> Use one model for changing data and another for reading it. Each can then be good at its own job.

CQRS stands for *Command Query Responsibility Segregation*.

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

A **restaurant with kitchen and menu board**.

In the kitchen there are rules, stocks and recipes (**writing side**). On the board in front, guests see what they need: dish, price, "sold out" (**reading side**). No guest goes into the cold store to find out what there is, and no cook works with a menu board.

Someone carries changes from the kitchen to the board (**projection**). Sometimes it takes a minute, and a guest orders the fish that has just run out. The kitchen then says no: **decisions are made there, not at the board**.

If the board is wiped, you write it again from what the kitchen knows (**rebuild**).

## Why?

Writing needs **rules**: aggregates, constraints, normalised tables. Reading needs **screens**: joined, calculated, sorted, in exactly the shape that is displayed. One model for both ends in a compromise: objects with 60 fields, and queries with nine joins.

## Four levels

| Level | What | Cost |
|---|---|---|
| 1 | Separate **code** for commands and queries, same tables | Almost nothing |
| 2 | Extra views or tables for reading, in the same database | Small |
| 3 | Reading copy in another store (Elasticsearch, Redis), updated by events | Delay, operation |
| 4 | With event sourcing (Topic 11) | High |

**Most systems need level 1, and level 2 in a few places.** CQRS does not mean two databases.

## Level 1

```ts
// Command: checks rules, changes, returns almost nothing
async function cancelOrder(cmd: { orderId: string; reason: string }) {
  const order = await orders.byId(cmd.orderId);
  order.cancel(cmd.reason);
  await orders.save(order);
}

// Query: plain SQL straight to the shape of the screen. No aggregate, no repository.
const orderList = (customerId: string) => db.query(`
  SELECT o.id, o.status, o.created_at, sum(i.qty * i.price) AS total
  FROM orders o JOIN order_items i ON i.order_id = o.id
  WHERE o.customer_id = $1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 20`, [customerId]);
```

## Projections

A **projection** turns events into a table for reading:

```
OrderPlaced    → INSERT INTO order_summary (id, customer_name, items, total, status)
OrderShipped   → UPDATE order_summary SET status = 'shipped' …
CustomerRenamed→ UPDATE order_summary SET customer_name = …
```

Requirements:

1. **Store the position** (the last event) in the same transaction as the change. Then a restart neither skips nor repeats.
2. **Can be rebuilt**: delete the table, play all events again, done. This is also how you add a column later.
3. Contains no rules. It only copies and calculates.

## The delay, and what to do about it

The reading copy is usually milliseconds behind. The user saves, sees the list, and the change is missing. Options:

- The command returns the **position** of its event, and the query waits until the projection has reached it, for a limited time.
- The interface shows the change at once from what it already knows.
- Directly after a change, read from the writing side.

## In production

- Measure the **delay of each projection**, in events and in seconds. Raise an alarm.
- **Rebuild beside the old one** (`order_summary_v2`), let it catch up, then switch. The users notice nothing.
- One faulty event stops a projection. Decide beforehand: stop and alarm (correct), or skip and note down (available).

## Common mistakes

- CQRS for everything. A list of countries needs one table and CRUD.
- Making decisions on the reading copy. Rules belong on the writing side, with current data.
- A separate database without needing it.
- A projection that cannot be rebuilt, because the events are gone.

## Advantages and disadvantages

**Advantages**

- Rules and screens do not get in each other's way.
- Reading becomes simple and fast, and can be scaled by itself.
- Several reading copies for different purposes.

**Disadvantages**

- More code, and data that exists twice.
- From level 3 on, reading lags behind.

## When to use it, and when not

**Use it when**

- Much more reading than writing, or screens far from the structure of the data.
- Complicated rules on one side and complicated lists on the other.

**Avoid it when**

- Simple CRUD.
- If users must see every change instantly everywhere, and a copy would only cause trouble.

## Interview questions

**Does CQRS need event sourcing?** No. A view in the same database is enough. They go well together, but each can be used alone.

**May a command return data?** An ID, a version or an error, yes. Not whole screens. The strict rule "nothing at all" is rarely practical.

## Exercises

1. Which level: an admin panel; a product search with filters on 5 million products?
2. Why must the position be stored in the same transaction as the change?

<details><summary>Answers</summary>

1. Level 1, or plain CRUD. Level 3, with a search engine.
2. Otherwise a crash in between repeats an event (wrong sums) or skips one.
</details>

## Summary

Separate changing from reading. Often it is enough to separate the code: commands through the rules, queries directly with SQL. If that is too slow, build reading tables from events with projections. Store the position with the change, keep projections rebuildable, measure the delay, and make decisions only on the writing side.

## Quiz

1. What does CQRS separate?
2. Does CQRS need two databases?
3. What is a projection?
4. Where are decisions made?
5. How do you add a column to a reading table later?

<details><summary>Quiz answers</summary>

1. The model for changing from the model for reading.
2. No. Separate code over the same tables is already CQRS.
3. Code that turns events into a table for reading.
4. On the writing side.
5. Change the projection and rebuild the table from the events.

</details>

## Runnable code

- [code/cqrs.ts](code/cqrs.ts): Commands with rules, a projection for reading with a stored position, waiting for one's own change, and a rebuild with a new column

---

← [Sagas](../09-sagas/) · [Event Sourcing](../11-event-sourcing/) →
