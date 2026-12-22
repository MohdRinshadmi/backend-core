# Topic 09 — Timeouts and Retries

> Every call over a network needs a time limit. Repeating helps with brief faults, and makes real overload worse.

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

**Phoning a doctor's surgery.**

You do not let it ring for an hour. After a minute you hang up (**timeout**). If it is engaged, you try again in two minutes, then in five, then in ten (**backoff**).

If all patients redialled every second, nobody would ever get through, and the line would stay engaged long after the rush is over (**retry storm**).

If the surgery closes at noon and everybody calls at exactly 2 p.m., the line collapses at 2 p.m. (**why jitter**).

If the answer is "we do not treat animals here", calling again does not help (**permanent error**). And if you were cut off just after saying "please book me in", you ask first whether the appointment exists, before booking a second one (**idempotency**).

## Without a timeout

A service hangs. Every request to it waits, holding memory, a connection and perhaps a transaction. After a minute, all 20 connections of the pool are waiting, and routes that have nothing to do with the service fail too. **A slow dependency is more dangerous than a dead one.**

```ts
const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
```

**Which value?** A little above the p99.9 of the normal time, and below what the user puts up with. "30 seconds, to be safe" protects nobody.

| Kind | Starting value |
|---|---|
| Establishing a connection | 1 s or less within a data centre |
| Answer of an internal service | 2–5 × p99 |
| Waiting for a connection from the pool | 1–2 s |
| `statement_timeout` in Postgres | 5 s for web requests |

## Deadlines instead of many timeouts

Three calls in a row, each with 3 s, may take 9 s, while the user left after 5. Better: **one** deadline for the whole request, passed on to everyone.

```ts
const signal = AbortSignal.timeout(5000);
const user = await getUser(id, { signal });
const orders = await getOrders(id, { signal });   // has whatever is left
```

Between services, send the remaining time in a header. gRPC does this by itself. Work that nobody is waiting for is wasted.

## What may be repeated?

Two conditions, and **both** must be met:

1. The error is **temporary**: timeout, broken connection, 502, 503, 504, 429. Not 400, 401, 404 or 422.
2. The action is **idempotent**: GET, PUT, DELETE, or POST with an idempotency key (Module 01, Topic 16). After a timeout you do not know whether it took effect.

## Waiting in between

```ts
const delay = Math.random() * Math.min(cap, base * 2 ** attempt);   // "full jitter"
```

- **Exponential**: 100, 200, 400 ms … gives the other side time to recover.
- **Jitter** (chance): without it, 1,000 clients that failed together all come back together, in waves.
- `Retry-After` takes precedence.

## How retries bring down a system

Three layers, each with three attempts:

```
Browser ×3 → Gateway ×3 → Service ×3 → Database:  27 requests instead of 1
```

And exactly when the database is struggling. Remedies:

1. **Repeat in one layer only**, usually the one closest to the problem or the outermost one that knows about idempotency.
2. **Retry budget**: at most 10% additional requests. If more fail, it is not a brief fault, and repeating stops.
3. **Circuit breaker** (Topic 10).

The state in which a system stays overloaded although the cause has gone, because of the retries alone, is called a **metastable failure**.

## Hedging

For fast reads with a long tail: if there is no answer after the p95 time, ask a second server as well, and take the first answer. Costs about 5% more requests and cuts p99 considerably. Only for idempotent reading.

## In production

- Check the defaults of your libraries. `fetch` in Node waits up to 300 seconds for headers, and `pg` has no query timeout.
- Measure retries as their own number. A rise is often the first sign of trouble.
- The outer timeout must be longer than the inner one, or the outer one gives up while the inner one is still repeating.

## Common mistakes

- `Promise.race` with a timer, without aborting the real request. It goes on running.
- `catch → try again`, three times, at once, for every kind of error.
- Retrying a payment without a key.
- Retries in the HTTP client, the SDK, the service mesh *and* your code, without anybody knowing.

## Advantages and disadvantages

**Advantages**

- Brief faults go unnoticed by users.
- Hanging services do not drag others down.
- Resources are released in predictable time.

**Disadvantages**

- Too short a timeout turns slow successes into errors.
- Careless retries multiply load and effects.

## When to use it, and when not

**Use it when**

- A timeout: always, with every call over a network.
- Retries: temporary errors with idempotent actions.

**Avoid it when**

- For errors that will happen again: validation, permissions.
- In every layer at once.

## Interview questions

**Why jitter?** So that clients that failed at the same time do not come back at the same time. It spreads the load evenly.

**When do retries do harm?** In the case of overload: they multiply the load just when capacity is lacking. Hence budget, breaker, and repeating in one layer only.

## Exercises

1. Base 100 ms, cap 2 s. How long does full jitter wait at most before the 1st, 4th and 8th repetition?
2. May it be repeated: `GET /orders` → 503; `POST /orders` → timeout; `PUT /users/7` → 422?

<details><summary>Answers</summary>

1. 100 ms, 800 ms, 2 s.
2. Yes. Only with an idempotency key. No, it would fail again.
</details>

## Summary

Set a timeout for every network call and pass on one deadline for the whole request. Repeat only temporary errors of idempotent actions, few times, with exponential pauses and jitter. Repeat in only one layer and with a budget, because retries multiply under overload. Abort the real request, not only the waiting.

## Quiz

1. Why is a slow service worse than a dead one?
2. Which two conditions must be met before repeating?
3. What is full jitter?
4. Three layers with three attempts each: how many requests at worst?
5. What does a retry budget do?

<details><summary>Quiz answers</summary>

1. Waiting requests hold connections and memory until nothing is left for others.
2. The error is temporary, and the action is idempotent.
3. A random waiting time between 0 and the exponential upper limit.
4. 27.
5. Limits additional requests to a share such as 10%, so that retries stop in a real failure.

</details>

## Runnable code

- [code/retries.ts](code/retries.ts): Deadlines that really abort, backoff with jitter, 27 requests from one, and a budget that stops a storm

---

← [Rate Limiting](../08-rate-limiting/) · [Circuit Breakers and Bulkheads](../10-circuit-breakers/) →
