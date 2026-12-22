# SQL vs NoSQL — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Relational: model data, ask anything. NoSQL: list questions, store answers.

## Single-table design
- **Partition key** decides which machine. **Sort key** decides the order inside.
- One query reads one partition, in order, from a given point.
- A **global secondary index** is a second copy of the data with other keys, updated slightly later.
- Every new question may need a new index and a backfill.

## Three questions before choosing
1. Which queries, how often, how fast?
2. Which facts must never disagree?
3. Who will run, back up and upgrade it?

## Polyglot, but with one source of truth
Postgres holds the truth. Search index, cache and warehouse are **copies** that can be rebuilt.

## What trips people up
- A **hot partition**: one celebrity's key receives all traffic.
- Filters in DynamoDB run after reading. You pay for what was read, not what was returned.
- MongoDB has transactions and joins (`$lookup`), but a design that leans on them wants to be relational.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
