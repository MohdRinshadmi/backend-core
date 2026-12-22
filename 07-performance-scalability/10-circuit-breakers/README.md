# Topic 10 — Circuit Breakers and Bulkheads

> If a service keeps failing, stop asking for a while. That protects you, and gives it time to recover.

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

**The fuse box at home.**

If a device has a short circuit, the fuse trips, before the house burns down (**open**). You do not stand there switching it on again every second. You wait, and try once, carefully (**half-open**). If it holds, all is well (**closed**).

And there is not one fuse for the whole house but one per room (**one per dependency**). If the kettle is broken, you still have light in the bedroom (**bulkhead**).

Whoever has a torch in the drawer (**fallback**) copes better. It only helps if the batteries are checked now and then.

## Why are timeouts not enough?

A service is down, and the timeout is 2 s. With 500 requests/s, 1,000 of them are waiting at any moment (Little's Law), although everyone knows the outcome. A **circuit breaker** remembers this and answers immediately.

## Three states

```
            too many errors
  CLOSED ───────────────────► OPEN ──── after 30 s ───► HALF-OPEN
    ▲                           ▲                          │
    │                           └────── test fails ────────┤
    └────────────────────────── tests succeed ─────────────┘
```

| State | Behaviour |
|---|---|
| **Closed** | Everything goes through, and errors are counted |
| **Open** | Immediate error, the service is not called |
| **Half-open** | A few test requests decide |

The names come from electricity: a *closed* circuit conducts.

## When should it open?

Better by **rate** than by number: "more than 50% errors in the last 10 seconds, with at least 20 requests". Five errors in a row can be chance with many requests, and two of two say nothing at night.

**What counts as an error?** Timeouts, broken connections, 5xx. **Not** 4xx: if a customer sends nonsense, the service is healthy. Many breakers also count answers that are too *slow*.

## And then?

The quick error is only worth something if you make something of it:

| Dependency | Fallback |
|---|---|
| Recommendations | Show bestsellers |
| Exchange rate | The last known one, with its time |
| Sending mail | Put in a queue |
| Payment | None. An honest message, and offer another way |

Beware of fallbacks that are never used and are broken when needed. Test them regularly, or leave them out.

## Bulkheads: separate compartments

A ship does not sink from one leak, as it has separate compartments. Limit the **number of simultaneous calls per dependency**:

```ts
const recommendations = new Bulkhead(10);   // never more than 10 at once
const payments        = new Bulkhead(50);
```

If the recommendations hang, at most 10 requests wait for them. All others get an immediate no, and payment continues as normal. A bulkhead works from the first moment, whereas a breaker first needs errors to learn from.

## The right order

```
fallback( breaker( bulkhead( retry( timeout( call )))))
```

Read from the inside: each single attempt has a time limit, is repeated, uses a place, and only the final result counts for the breaker.

## In production

- **One breaker per dependency**, better per instance or per route. One for everything turns off healthy things as well.
- State per process is enough. Sharing it over Redis is rarely worth it.
- Report every change of state. An open breaker is an alarm, not a solution.
- Make the pause grow if the test keeps failing, and add jitter.
- Provide a switch to open it by hand.

## Common mistakes

- Counting 4xx as errors. One faulty client then turns off the service for everybody.
- A very sensitive breaker, which turns small faults into large ones.
- In half-open, letting everything through at once. The service has just got up, and falls again.
- A breaker, but no timeout. With hanging calls it never learns anything.

## Advantages and disadvantages

**Advantages**

- Quick errors instead of long waits.
- One failed dependency does not bring down everything.
- The failed service is not buried under requests while it restarts.

**Disadvantages**

- One more state that must be understood and watched.
- Badly set, it causes failures itself.
- Fallbacks are more code paths to test.

## When to use it, and when not

**Use it when**

- Calls to services that can be slow or down, especially third parties.
- Optional functions that the page can do without.

**Avoid it when**

- Calls within the same process.
- Instead of timeouts. Those are always needed first.

## Interview questions

**What is a circuit breaker for?** It stops calls that will very probably fail. Callers get a quick answer and keep their resources, and the service gets a break.

**Breaker or bulkhead?** A bulkhead limits how much of your capacity a dependency can tie up. A breaker stops calling it. They complement each other.

## Exercises

1. 200 requests/s go to a service that hangs, with a timeout of 3 s. How many wait at once? And with a bulkhead of 20?
2. Which fallback for: login; number of unread messages; tax rate at the checkout?

<details><summary>Answers</summary>

1. 600. At most 20.
2. None, an error message. Leave out the number. A stored rate only if the business agrees: otherwise stop the purchase.
</details>

## Summary

A circuit breaker counts errors, opens when there are too many, answers immediately for a while, and then tries cautiously again. Count by rate with a minimum number, and do not count 4xx. Bulkheads limit the number of simultaneous calls per dependency, so that one cannot tie up everything. Both need timeouts, a sensible fallback and an alarm.

## Quiz

1. What does "open" mean for a circuit breaker?
2. What happens in half-open?
3. Why do 4xx errors not count?
4. What does a bulkhead limit?
5. Why does a breaker need timeouts?

<details><summary>Quiz answers</summary>

1. Calls are refused immediately, without contacting the service.
2. A few test calls decide whether it closes or opens again.
3. The request was wrong, and the service is healthy.
4. The number of simultaneous calls to one dependency.
5. Without them, hanging calls never end and are never counted as errors.

</details>

## Runnable code

- [code/breaker.ts](code/breaker.ts): A circuit breaker with all three states and a simulated clock, a bulkhead that keeps a hanging service in its compartment, and a fallback

---

← [Timeouts and Retries](../09-timeouts-and-retries/) · [Load Shedding and Backpressure](../11-load-shedding/) →
