# Topic 07 — Consistent Hashing

> Distribute keys over servers so that almost everything stays in place when a server is added or lost.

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

**Letters and postmen.**

Modulo is the rule "house number divided by the number of postmen". If one falls ill, *every* postman gets a completely new district.

The ring is a **circular road**. Each postman lives somewhere on it and serves the houses up to the next postman's home. If one falls ill, only the neighbour continues a bit further. All the others notice nothing.

But it is unfair that a single neighbour gets it all. So each gets **150 small sections** spread all over the town (**virtual nodes**). If one is ill, everyone takes over a few of their sections.

A house that receives a thousand parcels a day stays a problem for whoever is in charge of it, however fair the division (**hot key**).

## The problem with modulo

```ts
server = hash(key) % servers.length
```

Works, until the number changes. From 4 to 5 servers, **80%** of all keys move. With a cache this means: nearly everything is missing at once, and the database gets all the traffic. With a database it means: copy 80% of the data.

In general, `n / (n + 1)` of the keys move. The best possible would be `1 / (n + 1)`, only what the new server takes over.

## The ring

1. Imagine all hash values arranged in a circle.
2. Each server is placed at `hash(server)`.
3. A key belongs to the **next server clockwise** from `hash(key)`.

```
          A
      ·       ·
    D    key→   B        key lies between A and B → B
      ·       ·
          C
```

If B is removed, only B's keys move, to C. All others stay. If E is added, it takes a piece from just one neighbour.

## Virtual nodes

With four points, the pieces are of very unequal size, and if B fails, C alone gets its entire load. So each server gets **100 to 200 points** on the ring: `hash("A#0")`, `hash("A#1")`, …

- The shares become nearly equal.
- The load of a failed server spreads over *all* the others.
- A server twice as strong gets twice as many points.

## Replicas

To store three copies, take the next three **different** servers on the ring. The points of the same server are skipped. Cassandra and Dynamo work like this.

## Alternatives

| Method | Idea | Trait |
|---|---|---|
| **Rendezvous hashing** | For each key, `hash(key + server)` for all servers, highest wins | No ring, very even, but O(n) per key. Great up to about 100 servers |
| Jump hash | A few lines of arithmetic | Perfectly even, but servers can only be added or removed at the end |
| **Fixed slots** | 16,384 slots, and a table says which slot is where | Redis Cluster. Movement can be planned and controlled |

## Hot keys

Hashing distributes *keys* evenly, not *requests*. One very popular key still hits one server. Remedies: a small cache in the process, several copies (`key#1` … `key#5`), or **bounded loads**: if a server has more than 1.25 times the average, take the next one on the ring.

## In production

- All clients need the **same** list of servers and the same hash function. Two different opinions mean that writing goes to A and reading from B.
- Do not react to every brief failure by moving. A server that comes and goes makes keys wander back and forth.
- For databases, moving is a controlled process: copy, catch up, switch (Module 04, Topic 10).

## Common mistakes

- `hash % n` for caches whose number of servers changes.
- A ring without virtual nodes.
- A poor hash function. Similar names then lie side by side. No need for a cryptographic one: xxHash or Murmur will do.
- Using consistent hashing where a plain load balancer would do. It only makes sense if the *same* server brings an advantage.

## Advantages and disadvantages

**Advantages**

- Adding or removing a server moves only a small part.
- No central table needed, only the list of servers.
- Weights and replicas follow naturally.

**Disadvantages**

- Not perfectly even.
- All participants must agree on the list.
- Does not help against hot keys.

## When to use it, and when not

**Use it when**

- Distributed caches, sharded stores, WebSocket rooms, caching proxies.

**Avoid it when**

- Stateless servers: distribute by load, not by key.
- If the number of servers never changes.

## Interview questions

**What does consistent hashing solve?** When the number of servers changes, only about 1/n of the keys move instead of nearly all.

**What are virtual nodes for?** Even shares, spreading a failed server's load over all the others, and weights.

## Exercises

1. From 9 to 10 servers: which share moves with modulo, and which with a ring?
2. Why is a server that fails without virtual nodes dangerous for its neighbour?

<details><summary>Answers</summary>

1. 90%, against about 10%.
2. It takes over the entire load, up to double its own, may fail too, and the next one follows.
</details>

## Summary

With modulo, nearly all keys move when the number of servers changes. With consistent hashing, about 1/n do. Servers and keys lie on a ring, and the next server clockwise is responsible. Virtual nodes make shares even and spread the load of a failed server. Rendezvous hashing and fixed slots are good alternatives. Hot keys need other means.

## Quiz

1. Which share of the keys moves with modulo from 4 to 5 servers?
2. Which server is responsible for a key on the ring?
3. What do virtual nodes achieve?
4. How are replicas placed?
5. Which method does Redis Cluster use?

<details><summary>Quiz answers</summary>

1. About 80%.
2. The next one clockwise from the key's hash.
3. Even shares, and a failed server's load spreads over all the others.
4. On the next different servers on the ring.
5. 16,384 fixed slots with a table of who owns which.

</details>

## Runnable code

- [code/ring.ts](code/ring.ts): Modulo, ring and rendezvous compared: how much moves, how even it is, who takes over in a failure, replicas, weights and hot keys

---

← [Load Balancing](../06-load-balancing/) · [Rate Limiting](../08-rate-limiting/) →
