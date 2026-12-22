# Domain-Driven Design — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is DDD?
2. What is an aggregate?
3. What is a domain event?

## Intermediate

4. Why have several models of the same customer?
5. How large should an aggregate be?
6. What is an anaemic model?

## Advanced

7. How do bounded contexts relate to microservices?
8. A rule covers two aggregates. What are the options?
9. How do you find the core domain?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Designing software around the language and rules of the business, with clear borders between models.

**2.** A group of objects that must be consistent together and is changed only through its root.

**3.** A record that something important happened, in the past tense, such as `OrderSubmitted`.

**4.** Each area needs different data and rules. One common model grows without limit and ties teams together.

**5.** As small as the rules that must hold at once allow.

**6.** Objects with data but no behaviour, with the rules spread over services.

**7.** A context is a good upper limit for a service's responsibility. It can just as well be a module in a monolith.

**8.** Move the border, use a process with events and correction, or a reservation in a third small aggregate.

**9.** Ask what customers would miss if a competitor had everything else. Put your best people there, and buy the rest.

</details>
