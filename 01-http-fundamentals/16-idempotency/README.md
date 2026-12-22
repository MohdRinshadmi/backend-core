# Topic 16 — Idempotency

> An operation is idempotent if doing it twice leaves the same state as doing it once. It is what makes retries safe.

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

A **lift button**. Press it once, the lift comes. Press it ten times, the same one lift comes. The button is idempotent.

A **vending machine** is not. Each press costs another coin.

An idempotency key turns the vending machine into a lift button: you write an order number on the request. "Order 81, one cola." If the machine has already served order 81, it shows you the receipt again and gives no second can.

## Why it matters

A client sends "charge £50" and the connection drops. Three things could have happened:

```
1. The request never arrived       → retry is needed
2. It was processed, reply lost    → retry would charge twice
3. It is still being processed     → retry would charge twice
```

The client cannot tell these apart. This is a property of networks, not a bug you can fix. The only solution is to make the retry harmless.

Set operations are naturally idempotent (`balance = 50`). Relative operations are not (`balance = balance + 50`).

## Idempotency keys

For a POST, the client generates a unique key **once per intent** and sends the same key on each retry:

```
POST /charges
Idempotency-Key: 6f1c9c1e-…
```

The server:

1. Atomically claims the key (`INSERT … ON CONFLICT DO NOTHING`).
2. Claim succeeded → do the work, store the status and body against the key.
3. Key already finished → return the **stored response**. Do no work.
4. Key in progress → `409`, try again shortly.
5. Same key, different body → `422`. That is a client bug.

The claim must be atomic. "Check, then insert" lets two simultaneous retries both pass the check.

## In production

- Scope keys per user or account, and expire them after a day or so.
- **Same transaction:** write the key record and the business change together. If you crash between them, you either lose the key (duplicate work) or lose the work (the key claims it was done).
- For an external call such as a payment provider, pass your key on to it, because your transaction cannot cover its database.
- Do not store responses for failures that never started the work, such as validation errors and 503s, or a retry can never succeed.
- Queues deliver **at least once**, so consumers need the same technique (Module 09).

"Exactly-once delivery" over an unreliable network is not achievable. At-least-once delivery plus idempotent processing gives the same **effect**.

## Common mistakes

- Generating the key inside the retry loop. Every attempt then looks new.
- Deriving the key from the content. Two genuine purchases of the same item would collapse into one.
- A unique constraint on `(user, amount)` as a substitute, for the same reason.

## Advantages and disadvantages

**Advantages**

- Clients can retry without fear, which makes unreliable networks usable.
- Message queues, webhooks and payment calls become simple to reason about.

**Disadvantages**

- Needs storage for keys and results, with expiry.
- The details are subtle: atomic claims, crashes halfway, reused keys.

## When to use it, and when not

**Use it when**

- Every operation that moves money, sends messages, or creates something, if it can be retried.
- Every queue consumer and webhook handler.

**Avoid it when**

- Reads, PUT and DELETE are already idempotent by design.
- Cheap, harmless duplicates such as analytics events may not be worth it.

## Interview questions

**Is DELETE idempotent if the second call returns 404?** Yes. Idempotency concerns server state, not the response.

**Design a payment API that never double-charges.** Client key per intent, atomic claim, stored response, key forwarded to the provider, and a reconciliation job comparing your records with theirs.

## Exercises

1. Make "add 10 loyalty points" idempotent without a key header.
2. In the code, what happens if the process crashes after claiming but before finishing?

<details><summary>Answers</summary>

1. Record the cause: `INSERT INTO points(order_id, amount)` with a unique `order_id`. The balance is a sum.
2. The key stays "in progress" for ever. Give claims an expiry, and on takeover check whether the work actually happened.
</details>

## Summary

A failed response does not tell you whether the work happened, so clients must be able to retry safely. Design operations to be idempotent, or use a key: claim it atomically, do the work, and store the response in the same transaction. Repeats get the stored answer.

## Quiz

1. Is `balance = balance - 10` idempotent?
2. Who generates the idempotency key?
3. What should a repeat with the same key receive?
4. Same key, different body: what do you answer?
5. Why is "SELECT, then INSERT" unsafe for claiming a key?

<details><summary>Quiz answers</summary>

1. No.
2. The client, once per intention.
3. The stored original response.
4. 422, because it is a client bug.
5. Two requests can both find nothing and both proceed.

</details>

## Runnable code

- [code/idempotency.ts](code/idempotency.ts): Idempotency keys in a real SQL database: simultaneous sends, replay, reused keys and user scope

---

← [ETags](../15-etags/) · [Safe Methods](../17-safe-methods/) →
