# Topic 05 — Scaling Up and Out

> Make the machine bigger, or take more machines. Before either: make the work smaller.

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

A **bakery** with long queues.

First ask why each roll takes so long. Perhaps the flour is in the cellar (**missing index**). Then bake the most popular rolls in advance (**cache**). Then buy a larger oven (**scale up**), and only then open a second branch (**scale out**).

With a second branch, "I'll have the usual" no longer works, as the staff there do not know you. The customer card has to be readable everywhere (**stateless**).

If all branches get their flour from one mill, the tenth branch brings nothing: the mill is the limit (**the database**).

And if all the bakers have to discuss every recipe with one another, twenty bake less than ten (**coordination**).

## The order that saves money

1. **Do less.** A missing index or N+1 queries cost more than ten servers give back.
2. **Cache** (Module 05).
3. **Scale up**: a larger machine. No code changes, done in an hour.
4. **Scale out**: more machines. Needs a stateless application.
5. **Divide the data**: replicas, partitions, shards (Module 04).

| | Up (vertical) | Out (horizontal) |
|---|---|---|
| Change to the code | None | State has to leave the process |
| Limit | The largest machine | Whatever all share, mostly the database |
| If one fails | Everything is down | The others carry on |
| Price | Rises steeply at the top | Roughly linear |

## Stateless

Any server must be able to answer any request. What may not live in the memory or on the disk of one process:

| In the process | Goes to |
|---|---|
| Sessions | Redis, database, or a signed cookie |
| Uploaded files | Object storage (S3) |
| Rate limits, locks | Redis, database |
| Scheduled tasks | A job system, or a lock so that only one runs them |
| WebSocket connections | Stay there, but messages are passed between servers (pub/sub) |

A cache in memory is allowed, as long as it may be missing or a little old.

## Why twice the servers are not twice as fast

**Amdahl:** if 5% of the work can only be done one at a time, the limit is 20-fold, however many machines you have.

**Universal Scalability Law** (Gunther) adds coordination: everyone has to agree with everyone, and from some point more machines make it *slower*.

```
X(n) = n / (1 + α(n − 1) + β·n(n − 1))     α: waiting for one another   β: agreeing with one another
```

In a backend the shared part is nearly always the primary database. Adding application servers to a database that is already full only lengthens its queue.

## Autoscaling

```yaml
minReplicas: 3
maxReplicas: 20
target: 60% CPU
```

`needed = ⌈current × measured / target⌉`. With 4 servers at 90% and a target of 60%: ⌈4 × 90 / 60⌉ = 6.

- It takes **minutes** until a new server helps: measure, decide, start, warm up. The reserve has to last that long.
- **Up quickly, down slowly**, or the number swings back and forth.
- The right measure: CPU for calculation, number of open requests for waiting, **length or age of the queue** for workers.
- Always set a maximum. Otherwise an attack or an endless loop pays into your bill, or your database drowns in connections.

## In production

- **At least two** instances, better three, in different zones. Even with little traffic: this is about failures.
- Plan for **N+1**: if one of three servers fails, the other two must carry everything. So each may be at 66% at most.
- Know your next limit: "at 800 requests/s the connections to the database run out".
- For known peaks (sales, TV), scale up beforehand by schedule.

## Common mistakes

- Scaling out before anyone has looked at the slowest query.
- Autoscaling on CPU for a service that only waits. Its CPU stays at 10% while requests pile up.
- Forgetting that `servers × pool size` hits the limit of the database.
- Starting with microservices, sharding and Kubernetes for 50 users. One machine of today handles thousands of requests/s.

## Advantages and disadvantages

**Advantages**

- Up: simple and immediately effective.
- Out: survives failures and grows further.
- Autoscaling follows the traffic and saves money at night.

**Disadvantages**

- Up: there is a top end, and a single machine can fail.
- Out: state, deployment and troubleshooting become harder.
- Autoscaling reacts late and can swing.

## When to use it, and when not

**Use it when**

- Measurements show that a resource is full although the work itself is reasonable.
- Two or more instances for availability: always in production.

**Avoid it when**

- As a substitute for an index.
- More application servers when the database is the limit.

## Interview questions

**When vertical, when horizontal?** Vertical first, as it is simple, above all for databases. Horizontal for availability and beyond the largest machine.

**How would you go from one server to a million users?** Step by step, always at the present limit: database on its own machine, indexes, cache and CDN, several stateless servers behind a load balancer, read replicas, background jobs, and only then partitions or shards.

## Exercises

1. 6 servers at 80% CPU, target 60%. How many does the autoscaler want?
2. 10% of the work cannot be divided. How much faster can it become at most?

<details><summary>Answers</summary>

1. ⌈6 × 80 / 60⌉ = 8.
2. Tenfold.
</details>

## Summary

Reduce the work first, then cache, then scale up, then out. Scaling out needs stateless servers: sessions, files and counters go elsewhere. The shared part sets the limit, usually the database. Autoscaling takes minutes, so keep a reserve, go down slowly and set a maximum.

## Quiz

1. What is the first step with a slow system?
2. What does stateless mean?
3. By Amdahl, what is the limit if 5% cannot be divided?
4. Why scale down slowly?
5. Why at least two instances with little traffic?

<details><summary>Quiz answers</summary>

1. Measure and reduce the work, e.g. with an index.
2. Any server can answer any request, because nothing important is only in its memory.
3. 20-fold.
4. So that the number of servers does not swing up and down.
5. Because one can fail, or is being replaced during a deployment.

</details>

## Runnable code

- [code/scaling.ts](code/scaling.ts): Limits by Amdahl and Gunther, two real servers losing a session, and an autoscaler that swings until it learns patience

---

← [Memory and Streams](../04-memory-and-streams/) · [Load Balancing](../06-load-balancing/) →
