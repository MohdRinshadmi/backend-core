# Topic 04 — Service Communication and API Gateways

> Every call between services can be slow, fail, or succeed without telling you. Decide for each one whether you need the answer now.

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

**Phoning and writing.**

A phone call (synchronous) gives you an answer at once, but the other person must be there, and you both wait while one looks something up. If they ring a third person in the meantime, three people are waiting.

A letter (asynchronous) is always accepted. The other person answers when they have time, and nobody stands around. But you need to note down what you have sent, and a letter may arrive twice.

The **gateway** is the reception desk of a big company. Visitors do not have to know in which room the accountant sits. But the reception should not start doing the accounts.

## Synchronous or asynchronous?

| | Synchronous (HTTP, gRPC) | Asynchronous (queue, events) |
|---|---|---|
| You get | An answer, or an error, now | "Accepted"; the result comes later |
| If the other side is down | You fail too | The message waits |
| Load peaks | Go straight through | Smoothed by the queue |
| Hard part | Timeouts, chains of failure | Order, duplicates, following a process |
| Use for | Questions: "What is the price?" | Facts and work: "The order was placed" |

**Rule of thumb:** ask synchronously, tell asynchronously. If the user does not need the result to see the next page, it can go on a queue.

## Fewer calls

The most reliable call is the one you do not make.

- **Keep a copy** of the data you need often, updated by events. The order service can store the customer's name.
- **Pass it along.** If the caller already knows the price, it need not be fetched again.
- **Batch.** `GET /products?ids=1,2,3` instead of three calls.
- **In parallel**, if the calls do not depend on each other. Three calls of 100 ms take 100 ms, not 300.

## API gateway

One entrance for all clients:

```
web, mobile ─► gateway ─┬─► orders
                        ├─► products
                        └─► reviews
```

It does what every service would otherwise repeat: TLS, identifying the user, rate limits, routing, request IDs, logs. It should contain **no business rules**. Otherwise it becomes a bottleneck for all teams.

A **backend for frontend (BFF)** is a small gateway per kind of client. It combines several services into exactly the data one screen needs, and belongs to the team that builds that screen.

## Finding each other

Addresses change all the time. With **service discovery**, a name leads to healthy instances. In Kubernetes `http://orders` is enough. A **service mesh** (Istio, Linkerd) puts a small proxy next to each service, which handles encryption, retries and metrics.

## Context to pass along

- **Trace ID** (`traceparent`), so that one request can be followed through all logs.
- **Deadline**: the time that remains. A service with 50 ms left need not start a query of 200 ms.
- **Identity** of the user, as a verifiable token, not as a plain header that anyone could set.

## In production

- **Every call has a timeout.** Node's `fetch` otherwise waits for minutes (Module 07, Topic 09).
- Decide for each dependency: is the page useless without it, or only less nice? Reviews may be missing. The price may not.
- Draw a map of who calls whom, and look for circles and long chains.
- Test with a dependency that answers slowly, not only with one that is down. Slow is worse.

## Common mistakes

- Chains: A waits for B, which waits for C, which waits for D. Failures and delays add up.
- Calls in a loop: N+1 over the network.
- Retrying at each level, so that one failure becomes 27 calls.
- Trusting internal requests blindly. Check the identity there as well (Module 02, Topic 10).

## Advantages and disadvantages

**Advantages**

- **Synchronous**: simple to understand, with an immediate result.
- **Asynchronous**: sender and receiver need not be up at the same time, and peaks are smoothed.
- **Gateway**: security and logging in one place.

**Disadvantages**

- **Synchronous**: failures and delays travel up the chain.
- **Asynchronous**: harder to follow and to test.
- **Gateway**: one more step that must never fail.

## When to use it, and when not

**Use it when**

- **Synchronous** for questions whose answer is needed now.
- **Asynchronous** for everything that may happen a moment later.
- **BFF** if screens need data from many services.

**Avoid it when**

- Long synchronous chains.
- Business rules in the gateway.
- A service mesh for five services.

## Interview questions

**When do you choose a queue over an HTTP call?** When the caller does not need the result at once, when the work may wait, or when the receiver may be down.

**Gateway or BFF?** A gateway does the same for all clients. A BFF shapes data for one. Many systems have both.

## Exercises

1. Placing an order: which steps must be synchronous?
2. A page needs A (80 ms), then B (50 ms) with the result of A, and C (120 ms) by itself. What is the shortest time?

<details><summary>Answers</summary>

1. Checking stock and payment authorisation, if the customer should see the result. Email, invoice, statistics and delivery can be asynchronous.
2. 130 ms: A then B takes 130, with C running at the same time.
</details>

## Summary

Ask synchronously, tell asynchronously. Avoid calls by keeping copies, batch and run in parallel what remains, and give each call a timeout. Pass on trace ID, deadline and identity. Let a gateway handle common tasks without business rules, and decide for each dependency what happens when it is missing.

## Quiz

1. When is an asynchronous message the better choice?
2. What should not be in a gateway?
3. What is a BFF?
4. Why pass a deadline along?
5. Which is worse: a dependency that is down, or one that is slow?

<details><summary>Quiz answers</summary>

1. When the caller does not need the result at once.
2. Business rules.
3. A backend that combines data for one kind of client.
4. So that services stop working on answers nobody waits for.
5. Usually the slow one, as it ties up your resources.

</details>

## Runnable code

- [code/gateway.ts](code/gateway.ts): A backend for frontend over three services: calls in parallel, optional parts, deadlines and request IDs

---

← [Monolith vs Microservices](../03-monolith-vs-microservices/) · [Message Queues](../05-message-queues/) →
