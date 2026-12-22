# Relational Modeling — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are primary and foreign keys?
2. What is normalization for?
3. How do you model many-to-many?

## Intermediate

4. UUID or auto-increment?
5. When do you denormalize?
6. What is a partial unique index good for?

## Advanced

7. How do you prevent overlapping bookings under concurrency?
8. How would you model a multi-tenant system?
9. What are the downsides of soft deletes?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A primary key identifies a row. A foreign key refers to a row in another table, and the database checks that it exists.

**2.** It stores each fact once, so updates cannot leave contradictions.

**3.** With a join table holding both keys.

**4.** Auto-increment is small and fast. UUIDs can be made anywhere and reveal no counts. UUIDv7 is time-ordered, which suits indexes.

**5.** When a measured, frequent read is too expensive, and there is a clear way to keep the copy correct.

**6.** Rules such as "one open cart per customer" or "unique among rows that are not deleted".

**7.** With an exclusion constraint on resource and time range, or a unique row per slot. A check in code has a race.

**8.** `tenant_id` in every table and in composite foreign keys, so a row cannot point to another tenant. Add row-level security as a second barrier.

**9.** Every query and unique rule must know about them, tables grow, and privacy law may demand real deletion. An archive table is often cleaner.

</details>
