# Topic 11 — Load Shedding and Backpressure

> When more arrives than you can manage, say no early. Otherwise you will end up managing nothing at all.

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

A **restaurant on Saturday evening**.

The bad host lets everyone in. 200 guests sit at 80 places, the kitchen cooks without a break, and each meal arrives after two hours, when the guest has left. Everyone has worked hard, and nobody has eaten (**throughput without goodput**).

The good host says at the door: "We are full, please come back at nine" (**503 with Retry-After**). That takes five seconds, and the 80 inside have a good evening.

On busy days there is a smaller menu (**degrading**). Regulars with a reservation are let in before the curious (**priorities**).

And a kitchen that calls to the waiters, "No new orders for five minutes", practises **backpressure**.

## What happens under overload

A service can do 1,000 requests/s, and 1,300 arrive. Without protection, the queue grows by 300 every second. After 10 seconds each request waits 3 seconds, and the clients have given up. The server works at full power on answers **that nobody is waiting for any more**.

```
throughput:  1,000/s   ← looks good
goodput:         0/s   ← useful answers, in time
```

The target is **goodput**: useful answers within the time limit.

## Queues must have an end

An unlimited queue does not solve overload. It turns it into waiting time, and then into memory running out.

```
sensible length ≈ time that a request may wait × requests per second
                =        0.2 s                 ×  1,000/s           = 200
```

If it is full: `503` with `Retry-After`, in under a millisecond.

A hidden queue is everywhere: the TCP backlog, the event loop, the waiting list of the connection pool, the message queue. Each needs a limit.

## Backpressure or shedding?

| | Backpressure | Load shedding |
|---|---|---|
| Idea | "Send more slowly" | "Not this one" |
| Works if | The sender can wait: streams, workers, internal services | The sender is the whole world |
| Example | `write()` returns false, pull instead of push | 503 |

Both are honest. The dishonest way is to accept everything and then fail.

## What to refuse first

Not every request is worth the same:

| Priority | Example |
|---|---|
| 1 Critical | Payment, login, health checks |
| 2 Normal | Product pages |
| 3 Can be missing | Recommendations, statistics |
| 4 Background | Crawlers, prefetching, exports |

Let the lower ones go first: from 70% utilisation no more background, from 85% no more extras, and so on. Do it consistently: whoever has been let into step 1 of the checkout should get through step 2 as well.

## How do I notice that I am full?

Not by the CPU alone. Better:

- **Number of requests in progress** (concurrency). Simple and robust.
- **Waiting time in the queue**: more than 100 ms for a while means overloaded.
- **Delay of the event loop** in Node.

An **adaptive limit** finds the right value itself: slowly up while the response time is good, quickly down when it rises.

## Newest first

Under overload, serving the **newest** first (LIFO) is often better. The oldest one has probably given up already. And before starting: has its deadline already passed? Then throw it away.

## Degrading

Between "all" and "nothing" lies a lot: smaller images, older cache, simplified search, read-only mode, or a waiting room. Prepare switches for this (feature flags), and practise using them.

## In production

- A refusal has to be **cheap**: decide before login, database and parsing the body.
- Do not refuse health checks, or the balancer removes the busy server, and the others get even more.
- Tell clients to come back later and at different times (`Retry-After` plus jitter).
- Load test to 200% and beyond. Goodput has to stay flat, and must not collapse.

## Common mistakes

- Unlimited queues "so that nothing gets lost".
- Refusing only when memory is full.
- A retry without pause after a 503. Shedding is then pointless.
- Autoscaling as the only answer. It takes minutes. Shedding takes milliseconds and covers the time in between.

## Advantages and disadvantages

**Advantages**

- The service stays usable under overload, instead of collapsing.
- It recovers immediately once the peak is over.
- The important things work to the end.

**Disadvantages**

- Some users see an error, on purpose.
- Priorities have to be agreed on with the business.

## When to use it, and when not

**Use it when**

- Every service that can receive more traffic than it can handle, which means every public one.

**Avoid it when**

- In place of capacity. Whoever sheds every day needs more servers or less work.
- For tasks that must not be lost: accept those in a durable queue, and refuse at its entrance.

## Interview questions

**What is load shedding?** Deliberately refusing part of the requests under overload, so that the rest get good answers.

**How does it differ from rate limiting?** Rate limiting looks at the *caller* and its quota. Load shedding looks at the state of the *server*, whoever is calling.

## Exercises

1. A service handles 200 requests/s, and clients wait for at most 2 s. Work itself takes 100 ms. How long may the queue be at most?
2. Which would you refuse first: checkout, product search, "customers also bought", login?

<details><summary>Answers</summary>

1. (2 − 0.1) × 200 = 380 at the very most. Better much shorter, e.g. 100, so that answers are still quick.
2. "Customers also bought", then search. Checkout and login last.
</details>

## Summary

Under overload a service without protection works on answers nobody waits for any more. Limit every queue, refuse early and cheaply with 503 and Retry-After, and let the unimportant go first. Use backpressure where the sender can wait. Measure goodput, and notice overload by concurrency and waiting time, not by CPU alone.

## Quiz

1. What is goodput?
2. What is wrong with an unlimited queue?
3. Which status signals overload?
4. How does backpressure differ from load shedding?
5. Why can newest-first be sensible under overload?

<details><summary>Quiz answers</summary>

1. Useful answers per second that arrive in time.
2. Waiting times grow until every answer comes too late.
3. 503 Service Unavailable, with `Retry-After`.
4. Backpressure slows the sender, and load shedding refuses requests.
5. The oldest requests have probably been given up already.

</details>

## Runnable code

- [code/shedding.ts](code/shedding.ts): The same overload with an unlimited queue, a short queue, newest first and priorities, and a real server that refuses in time

---

← [Circuit Breakers and Bulkheads](../10-circuit-breakers/) · [Module index](../) →
