# Topic 03 — Monolith vs Microservices

> Microservices mainly solve a problem of people: many teams that want to release independently. You pay for that with a distributed system.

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

**One household or separate flats.**

In one household (the monolith) you call across the hall, share a kitchen, and settle things at once. With thirty people it becomes chaos: everyone waits for the bathroom.

Separate flats (microservices) give everybody their own rhythm. But now there are thirty kitchens, thirty leases and thirty boilers, and to borrow sugar you must ring a bell and hope someone is at home.

A **shared house with clear room doors and a cleaning rota** (the modular monolith) is enough for most groups. And thirty flats in which nobody may cook unless all the others do so too: that is the distributed monolith.

## The options

```
Big ball of mud      one program, everything calls everything
Modular monolith     one program, strict borders inside          ← start here
Services             a few programs, split for clear reasons
Microservices        many small programs, one team each
Distributed monolith many programs that can only be released together   ← the worst of both
```

## What you gain and what you pay

| | Monolith | Microservices |
|---|---|---|
| Calling another part | Function call, under 1 µs, never lost | Network call, ~1 ms, may fail or hang |
| Change across parts | One commit | Several releases in the right order |
| Consistency | A database transaction | Events, sagas, "a bit later" |
| Finding a bug | One stack trace | Tracing over many logs |
| Release | All together | Each team by itself |
| Scaling | Everything together | Each part by itself |
| Failure of one part | Can take everything down | Can be contained, *if* you build it so |
| Operations | One pipeline | Dozens of pipelines, dashboards, on-call rotas |

**Availability multiplies.** A request that needs five services, each 99.9% available, succeeds 99.5% of the time. That is about 3.6 hours of failure a month instead of 43 minutes.

## Good and bad reasons to split

**Good:** teams block each other's releases; one part needs very different hardware or scaling; one part must be isolated for security or law; one part must survive the failure of others.

**Bad:** "the code is messy" (a split spreads the mess over a network); "Netflix does it"; a different language for fun; "for scaling", although a monolith can run in 50 copies too.

## The modular monolith

One deployment, but with real borders:

- Each module has a **public face** (`index.ts`). Others may import only that.
- Each module owns its **tables**. No joins into another module's tables.
- Modules talk by calls to the public face, or by events.
- A tool checks this in CI.

You get most of the order, with none of the network. If a module must become a service later, the cut is already prepared.

## Splitting later: the strangler fig

```
1. Put a proxy or façade in front of the old part.
2. Build the new service for one narrow function.
3. Send a little traffic to it, compare the answers, then more.
4. Move its data, with one owner at any time.
5. Delete the old code. Repeat.
```

Never rewrite everything at once. The old system keeps changing while you work.

## In production

- **One service, one database.** Two services sharing tables are one service with two deployments.
- Before the first split, have automated deploys, central logs, tracing and alerts. Without them you are blind.
- **Conway's Law:** systems come to look like the organisation that builds them. Draw service borders along team borders.
- Rough guide: fewer than about three teams rarely profit from microservices.

## Common mistakes

- Cutting by technical layer (a "database service", a "validation service"). Every feature then changes all of them. Cut by business ability.
- Nanoservices: ten services for one page.
- Shared libraries containing business rules, which force everyone to update at once.
- Starting with microservices for a product nobody uses yet. You do not know the borders, and moving one between services costs far more than between folders.

## Advantages and disadvantages

**Advantages**

- **Monolith**: simple to build, test, release and debug, with real transactions.
- **Microservices**: independent releases, scaling and technology per team, and containable failures.

**Disadvantages**

- **Monolith**: releases and failures affect everyone, and borders wash out without discipline.
- **Microservices**: network failures, eventual consistency, and a lot of operations work.

## When to use it, and when not

**Use it when**

- **Modular monolith**: nearly every new system.
- **Services**: several teams in each other's way, or parts with very different needs.

**Avoid it when**

- Microservices as a cure for messy code, or for a product without proven borders.
- A rewrite in one go.

## Interview questions

**What is a distributed monolith?** Services so closely tied that they must be released together, for instance through shared tables or long chains of synchronous calls.

**How do you choose borders?** By business ability and bounded context: high cohesion inside, few and stable calls between.

## Exercises

1. Ten services in a chain, each 99.95% available. What is the result?
2. A start-up with six developers wants 12 microservices. What do you advise?

<details><summary>Answers</summary>

1. 0.9995¹⁰ ≈ 99.5%.
2. A modular monolith. Six people cannot run twelve pipelines, and the borders will move.
</details>

## Summary

Start with one deployment and strict borders inside. Split off a service only for a clear reason, such as team independence, different scaling or isolation. Each split turns safe function calls into network calls and transactions into eventual consistency. Cut along business abilities, give each service its own data, and move step by step.

## Quiz

1. Which problem do microservices mainly solve?
2. What is a distributed monolith?
3. What is the availability of five services at 99.9% in a row?
4. Who may read a service's tables?
5. What is the strangler fig pattern?

<details><summary>Quiz answers</summary>

1. Independent work and releases for many teams.
2. Services that can only be released together.
3. About 99.5%.
4. Only that service.
5. Replacing an old system piece by piece behind a façade.

</details>

## Runnable code

- [code/boundaries.ts](code/boundaries.ts): A checker for module borders that finds forbidden imports, foreign tables and cycles, plus the price of a network call

---

← [Domain-Driven Design](../02-domain-driven-design/) · [Service Communication and API Gateways](../04-service-communication/) →
