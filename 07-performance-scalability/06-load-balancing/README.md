# Topic 06 — Load Balancing

> A load balancer distributes requests over several servers, and leaves out those that are ill.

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

The **attendant at the checkouts** in a supermarket.

- "You to 1, you to 2, you to 3" (**round robin**) ignores that at 2 someone is paying with coins.
- "Go to the shortest queue" (**least connections**) works well.
- If *four* attendants shout at the same time, "Checkout 5 is free!", everybody runs to 5 (**herd**). Better that each looks at two checkouts at random and takes the shorter one (**power of two**).

A checkout whose cashier is ill is closed (**health check**). If someone has only gone to fetch change, you send nobody there for a moment, but you do not dismiss them (**readiness, not liveness**).

Beware of a checkout where everyone is sent away at once with "not working". Its queue is always the shortest.

## Where it sits

```
Client ─► DNS ─► Load balancer ─► Server 1
                              ├─► Server 2
                              └─► Server 3 ✗ (health check failed)
```

| | Layer 4 (TCP) | Layer 7 (HTTP) |
|---|---|---|
| Sees | Addresses and ports | Path, headers, cookies |
| Decides | Per connection | Per request |
| Can | Very fast, any protocol | Routes, TLS, retries, compression |
| Example | AWS NLB, IPVS | nginx, HAProxy, Envoy, AWS ALB |

With HTTP/2 and gRPC, many requests run over one connection that stays open for a long time. A layer 4 balancer then sends everything to **one** server. Use layer 7 there.

## Algorithms

| Algorithm | Idea | Good for |
|---|---|---|
| Round robin | One after another | Equal servers, equal requests |
| Weighted | Stronger ones get more | Different machines, canary releases |
| **Least connections** | Whoever has the fewest open requests | Requests of different length |
| Random | By dice | Surprisingly good, no state needed |
| **Power of two choices** | Draw two at random, take the less busy one | Several balancers side by side |
| Hash | The same key always goes to the same server | Caches (Topic 07) |

**Why not round robin?** If one server is slow, it still gets its share, and its queue grows. "Least connections" automatically gives it less, as its requests stay open longer.

**Why power of two?** With several balancers, each with slightly old numbers, all would choose the same "freest" server at the same moment and flood it. Two random candidates are nearly as good, without this herd effect.

## Health checks

| Check | Question | If not |
|---|---|---|
| **Liveness** | Is the process still alive? | Restart |
| **Readiness** | May it receive requests? | Take out, do not restart |

- Require several failures in a row before removing, and several successes before taking back.
- **Do not check the shared database in liveness.** If it fails for a moment, all servers are restarted at once, and a small problem becomes a large one.
- If *all* are considered ill, good balancers send to all anyway ("panic mode"). The check is then more likely to be wrong.

**Passive checks** (outlier detection): a server that returns five 5xx in a row gets a break, even if `/health` is green.

The trap: a broken server that answers immediately with 500 has few open connections. "Least connections" then sends it *more and more*. That is why passive checks matter.

## Taking a server out

1. Readiness becomes "no". 2. Wait until all balancers have noticed. 3. Finish open requests. 4. Exit.

Without step 2, every deployment costs some errors.

## In production

- The balancer itself must not be the one point of failure. Use two, or a managed one.
- **Sticky sessions** (always to the same server by cookie) hide state in memory, and distribute badly. Better stateless (Topic 05).
- Forward `X-Forwarded-For` and `X-Forwarded-Proto`, and trust these only if they come from the balancer.
- Set the keep-alive time of the server longer than that of the balancer, or you get occasional 502s (Module 01, Topic 12).
- Repeat automatically only for safe methods, and only with a budget (Topic 09).

## Common mistakes

- Round robin with requests between 5 ms and 30 s.
- `/health` always returns 200, even if the server cannot do anything.
- Restarting because the database is missing.
- A new server gets its full share at once, with cold caches. Use "slow start".

## Advantages and disadvantages

**Advantages**

- Failures of single servers go unnoticed.
- Deployment without interruption.
- TLS, routing and limits in one place.

**Disadvantages**

- One more component in every request.
- Wrong health checks can take everything down.

## When to use it, and when not

**Use it when**

- From the second server on.
- With one server too, if you want to exchange it without downtime.

**Avoid it when**

- Sticky sessions as a lasting solution for state in memory.

## Interview questions

**L4 or L7?** L4 distributes connections without looking inside: quick and general. L7 understands HTTP, and can distribute by path, per request, and repeat.

**How does least connections help with a slow server?** Its requests stay open longer, its number rises, and it is chosen less often.

## Exercises

1. Three servers, one of them half as fast. What does round robin do, and what would you use?
2. A server returns an error for everything within 1 ms. Why does it get especially much traffic with least connections?

<details><summary>Answers</summary>

1. It gives each a third, and the slow one is overloaded first. Least connections, or weights.
2. Its number of open requests is nearly always 0. Passive checks take it out.
</details>

## Summary

A load balancer distributes requests and avoids ill servers. Least connections or the power of two choices deal with slow servers better than round robin. Liveness restarts, readiness takes out, and neither should depend carelessly on shared services. Passive checks find servers that fail quickly. Take servers out in order before you stop them.

## Quiz

1. What does least connections look at?
2. Why is the power of two choices popular?
3. What happens if liveness fails?
4. What happens if readiness fails?
5. Why is L4 bad for gRPC?

<details><summary>Quiz answers</summary>

1. The number of open requests per server.
2. Nearly as good as the best choice, without all balancers running to the same server.
3. The process is restarted.
4. The server gets no new requests, but keeps running.
5. One long connection carries all requests, so they all go to one server.

</details>

## Runnable code

- [code/balancer.ts](code/balancer.ts): Four algorithms against one slow server, the trap of the server that fails quickly, and health checks with a real proxy

---

← [Scaling Up and Out](../05-scaling/) · [Consistent Hashing](../07-consistent-hashing/) →
