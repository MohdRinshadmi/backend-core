# Monolith vs Microservices — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a monolith?
2. Name two advantages and two disadvantages of microservices.
3. What is a modular monolith?

## Intermediate

4. How do you decide where to cut?
5. Why one database per service?
6. How do you move from a monolith to services?

## Advanced

7. How do you recognise a distributed monolith, and repair it?
8. How do you query data spread over several services?
9. When would you merge services again?

---

## Answer sketches

<details><summary>Show</summary>

**1.** One application released as a unit. That says nothing about whether it is tidy inside.

**2.** Independent releases and scaling; more complicated operations and no common transactions.

**3.** One deployment divided into modules with enforced borders and their own data.

**4.** Along business abilities and bounded contexts, with few calls and no shared tables.

**5.** Otherwise every schema change concerns several teams, and nobody can be released alone.

**6.** Step by step behind a façade, beginning with a part that has few connections.

**7.** Releases must be coordinated, and failures spread. Merge what always changes together, replace synchronous chains with events, separate data.

**8.** Combine in a gateway or backend for frontend, or build a read model from events.

**9.** When they always change together, belong to one team, or talk to each other constantly.

</details>
