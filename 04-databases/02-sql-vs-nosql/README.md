# Topic 02 — SQL vs NoSQL

> "NoSQL" is not one thing. It is a group of databases that each gave something up to be excellent at something else.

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

**A relational database is a well-stocked kitchen.** Ingredients are sorted on shelves. You can cook any dish, even one you invented today, but each takes some preparation (joins).

**A key-value or single-table store is a vending machine.** Press B4 and the snack drops at once, for a million people a day. But you can only get what was packed into a slot beforehand. "Everything without nuts, sorted by calories" is not a button.

You choose the machine when you know exactly what people will press, and there are a great many of them.

## The families

| Family | Examples | Excellent at | Gives up |
|---|---|---|---|
| Relational | PostgreSQL, MySQL | Joins, constraints, transactions, unplanned queries | Effortless write scaling |
| Document | MongoDB | Self-contained nested objects | Cross-document integrity is your job |
| Key-value | Redis, DynamoDB | Lookup by key at any scale | Any query you did not plan |
| Wide-column | Cassandra, ScyllaDB | Huge write volumes, time-ordered data | Joins, flexible queries |
| Graph | Neo4j | Many-hop relationships | General workloads |
| Search | Elasticsearch | Text and facets | Being a source of truth |
| Column store | ClickHouse, BigQuery | Scanning billions of rows for analytics | Single-row updates |
| Vector | pgvector, dedicated engines | Similarity search | Exact queries |

## The key difference: what you design for

**Relational:** model the *data*, then ask anything.
**NoSQL:** list the *queries* first, then shape the data to answer them.

DynamoDB example. "Get a customer with their recent orders" in one read:

```
PK            SK                    attributes
CUSTOMER#7    PROFILE               name, email
CUSTOMER#7    ORDER#2026-01-31#42   total, status
CUSTOMER#7    ORDER#2026-01-30#40   total, status
query: PK = CUSTOMER#7 AND begins_with(SK, 'ORDER#'), newest first
```

This is fast at any size. But if next month someone asks "total sales by product", the table cannot answer it without a new index or an export.

## Embed or reference? (document stores)

Embed when the child is always read with the parent and stays small, such as order lines. Reference when it is shared, large, or grows without limit, such as a user's log entries. An array that grows for ever will hit the document size limit, 16 MB in MongoDB.

## How to choose

**Start with PostgreSQL** unless you can name the reason not to. It covers documents (`jsonb`), text search, queues (`SKIP LOCKED`), geography and vectors well enough for most products.

Reasons that justify something else: sustained writes beyond one machine, extremely simple access at enormous scale, analytics over billions of rows, or serious search requirements.

**"Schemaless" is misleading.** The schema moves into application code, in as many versions as you have ever deployed.

## In production

- Have one source of truth. Search indexes, caches and warehouses are copies, and you must be able to rebuild them.
- Know the limits before launch: item size, partition throughput, consistency by default, and the price per read and write.
- Test with realistic key distribution. Even test data hides hot partitions.
- Each additional database needs an owner, backups, a restore test and an upgrade plan.

## Common mistakes

- Choosing for scale you do not have. One good Postgres server handles thousands of transactions per second.
- Several databases early on. Each needs backups, monitoring, upgrades and someone who understands it.
- Writing to two databases from the application with no plan for partial failure (Module 06, outbox).

## Advantages and disadvantages

**Advantages**

- **Relational**: any question, strong guarantees, one system for most needs.
- **NoSQL**: predictable speed at very large scale, and shapes that fit special work (search, graphs, analytics).

**Disadvantages**

- **Relational**: spreading writes over many machines is hard.
- **NoSQL**: queries must be planned in advance, and integrity moves into your code.

## When to use it, and when not

**Use it when**

- **Relational**: nearly every new product.
- **NoSQL**: a few known access patterns at very high volume, or a special job such as search or caching.

**Avoid it when**

- NoSQL "because it scales", without numbers.
- NoSQL "because the schema may change". A migration is easier than five versions of a document.

## Interview questions

**SQL or NoSQL for an e-commerce site?** Relational for orders, payments and stock, because correctness across rows matters. Add Redis for carts or caching, and a search engine for the catalogue, when needed.

**What does "eventually consistent" mean to a user?** They save a change, refresh, and may see the old value for a moment.

## Exercises

1. Design the DynamoDB keys for "messages in a chat room, newest first".
2. Which store for: click analytics; sessions; a social graph; invoices?

<details><summary>Answers</summary>

1. PK `ROOM#<id>`, SK `<timestamp>#<message id>`, read in reverse. A very busy room needs its partition split, for example by day.
2. Column store; Redis; start relational, then graph if many-hop queries dominate; relational.
</details>

## Summary

Relational databases model the data and answer any question. NoSQL stores shape the data around known questions and give up flexibility for speed and scale. Start with PostgreSQL, and add a special store only for a need you can name and measure.

## Quiz

1. What do you design first for DynamoDB?
2. What does "schemaless" really mean?
3. When should a child be embedded in a document?
4. Which store suits scanning billions of rows?
5. What is a sensible default database?

<details><summary>Quiz answers</summary>

1. The list of queries.
2. The schema lives in application code.
3. When it is small, bounded and always read with its parent.
4. A column store.
5. PostgreSQL.

</details>

## Runnable code

- [code/single-table.ts](code/single-table.ts): The same shop in a DynamoDB-like table and in SQL: how many items each question has to read

---

← [Relational Modeling](../01-relational-modeling/) · [Indexing](../03-indexing/) →
