# Topic 02 — Domain-Driven Design

> Build the software around the language and rules of the business. Draw borders where the language changes.

Domain-Driven Design (DDD) has two halves. The **strategic** half is about borders, and is useful almost everywhere. The **tactical** half is a set of code patterns for complicated rules.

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

A **hospital**. The word "patient" means a diagnosis to the doctor, a bed and a diet to the ward, and an invoice to the office.

Nobody tries to put everything on one form. Each department has its own (**bounded context**), and the patient number connects them. When the laboratory sends results in its own format, someone at reception copies the relevant part into the ward's form (**anti-corruption layer**).

And one person, the ward doctor, must sign every change to the treatment (the **aggregate root**). Visitors may not simply write something on the chart.

## Ubiquitous language

Use the words of the business in code, tables and conversation. If the warehouse says "dispatch", the method is `dispatch()`, not `updateStatus(3)`. Each translation between two vocabularies is a place for bugs.

## Bounded contexts

One word can mean different things:

```
Sales:      Customer = name, discount, credit limit
Shipping:   Customer = address, opening hours, ramp for lorries
Support:    Customer = open tickets, contract level
```

One `Customer` class for all three grows to 80 fields, and every team is afraid to touch it. A **bounded context** is an area where each word has exactly one meaning. Every context has its own model, and they refer to each other by ID.

These borders are the best candidates for modules, and later perhaps for services (Topic 03).

**Anti-corruption layer:** a small translator at the edge of your context, so that a foreign or old model does not spread into yours.

## Building blocks

| Block | Meaning | Example |
|---|---|---|
| **Value object** | Defined by its value, never changes | `Money`, `Email`, `DateRange` |
| **Entity** | Has an identity that stays | `Order` 42 |
| **Aggregate** | Entities that must be correct together, with one entry point (the root) | `Order` with its lines |
| **Domain event** | Something that happened | `OrderSubmitted` |
| **Repository** | Loads and saves a whole aggregate | `orders.byId(id)` |

## Aggregates in practice

```ts
order.addLine(sku, 2, Money.gbp(1999));      // the root checks every rule
order.lines.push(…);                         // must not be possible
```

Four rules of thumb:

1. **One transaction changes one aggregate.** Others follow through events, a little later.
2. **Keep them small.** Only what must be correct *at once* belongs inside.
3. Refer to other aggregates by **ID**, not by object.
4. Save with a **version** check (Module 04, Topic 06).

How to find the border: ask, "Which rule would be broken if these two changed separately?" If there is none, they are two aggregates.

## In production

- Start with conversations, not classes. **Event storming** is a workshop where people put everything that happens on a wall as sticky notes. Borders become visible where the words change.
- Put the effort into the **core domain**, the part that makes your company special. Buy or keep simple the rest, such as invoicing or login.
- Make invalid states impossible to write with types: `type Order = Draft | Submitted | Cancelled`.

## Common mistakes

- Using all the patterns for CRUD. Nobody needs an aggregate for a list of countries.
- **Anaemic models**: classes with only getters and setters, and all rules elsewhere.
- Huge aggregates. If `Customer` contains all orders, two unrelated orders block each other.
- One shared database model for every context.

## Advantages and disadvantages

**Advantages**

- Code and business speak the same language, so misunderstandings surface early.
- Clear borders for modules, teams and, later, services.
- Rules stand in one place and cannot be bypassed.

**Disadvantages**

- Takes time and access to people who know the business.
- The tactical patterns add code that simple systems do not need.

## When to use it, and when not

**Use it when**

- Complicated rules, many special cases, and a long life.
- Several teams in one system.

**Avoid it when**

- CRUD applications, prototypes, and technical tools.
- If nobody from the business can be asked.

## Interview questions

**Entity or value object?** If two with equal content are interchangeable, it is a value object. Two £5 amounts are the same. Two customers called Ada are not.

**How do you keep two aggregates consistent?** Change one, publish an event, and change the other in a second transaction. For a short time they differ, so ask the business whether that is acceptable. It usually is.

## Exercises

1. Is a seat part of the aggregate "Showing", or its own aggregate, in a cinema system?
2. Find three meanings of "product" in an online shop.

<details><summary>Answers</summary>

1. If the only rule is "one booking per seat", each seat can be its own. With a rule over all seats ("no single gaps"), the showing is the aggregate.
2. Catalogue: texts and pictures. Warehouse: weight and shelf. Pricing: price and discounts.
</details>

## Summary

Use the language of the business, and draw borders where a word changes its meaning. Inside a border, protect rules with small aggregates that have one entry point, and use value objects for things like money. Change one aggregate per transaction and inform others by events. Skip the patterns where there are no rules.

## Quiz

1. What is a bounded context?
2. What makes something a value object?
3. How many aggregates should a transaction change?
4. How do aggregates refer to each other?
5. What does an anti-corruption layer do?

<details><summary>Quiz answers</summary>

1. An area in which every term has exactly one meaning.
2. It is defined by its value and has no identity.
3. One.
4. By ID.
5. It translates a foreign model so that it does not spread into yours.

</details>

## Runnable code

- [code/aggregate.ts](code/aggregate.ts): An order that protects its own rules, a Money value object, a version check, and a translator between two contexts

---

← [Layers, Ports and Adapters](../01-layers-and-ports/) · [Monolith vs Microservices](../03-monolith-vs-microservices/) →
