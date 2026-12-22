# Indexing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an index?
2. What is the disadvantage?
3. What is a composite index?

## Intermediate

4. How do you order the columns?
5. What is a covering index?
6. Why might an index not be used?

## Advanced

7. Why a B-tree rather than a hash or binary tree?
8. B-tree or LSM tree?
9. How do you add an index to a huge live table safely?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A separate sorted structure that lets the database find rows without reading the whole table.

**2.** Slower writes and more space.

**3.** One over several columns, sorted by the first, then the second, and so on.

**4.** Equality first, then sorting or range.

**5.** One containing every column needed, so that the table is not visited.

**6.** A function on the column, a missing leading column, low selectivity, a type mismatch, or stale statistics.

**7.** Pages hold hundreds of keys, so few disk reads are needed, and the order supports ranges and sorting. A hash serves equality only.

**8.** B-trees update in place and read quickly. LSM trees write sequentially and merge later: faster writes, more work on reads and background compaction.

**9.** Concurrently, outside a transaction, at a quiet time, watching disk and replication lag, and then checking that it is valid.

</details>
