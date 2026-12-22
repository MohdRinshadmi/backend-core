# SQL vs NoSQL — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does NoSQL mean?
2. Name one advantage of each side.
3. What is a document database?

## Intermediate

4. Embed or reference?
5. What is single-table design?
6. Can Postgres replace a document store?

## Advanced

7. What is a hot partition, and how do you deal with it?
8. How do you move from MongoDB to Postgres without downtime?
9. How do you keep a search index in step with the main database?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A loose name for databases that do not use the relational model: document, key-value, wide-column, graph and others.

**2.** Relational: flexible queries with strong integrity. NoSQL: simple access at very large scale.

**3.** One that stores nested JSON-like objects and finds them by their fields.

**4.** Embed what is small, bounded and read together. Reference what is shared or grows.

**5.** Storing several entity types in one table with keys arranged so that each planned query reads one contiguous range.

**6.** Often. `jsonb` with GIN indexes covers many cases and keeps transactions and joins.

**7.** One key receiving more traffic than its machine can serve. Add a suffix to spread it, cache it, or choose another key.

**8.** Copy the data, follow changes with CDC, compare both, move reads, then writes, and keep a way back for a while.

**9.** Feed it from an outbox or CDC with versioned, idempotent updates, and be able to rebuild it from scratch.

</details>
