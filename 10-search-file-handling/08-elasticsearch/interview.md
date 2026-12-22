# Elasticsearch — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is Elasticsearch used for?
2. What is the difference between `match` and `term`?
3. What is a shard, and what is a replica?

## Intermediate

4. What does "near real time" mean?
5. When `must`, and when `filter`?
6. How do you change the type of a field?

## Advanced

7. How do you implement deep pagination?
8. How do you choose the number of shards?
9. Why should Elasticsearch not be the source of truth?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Searching in texts with ranking, facets and filters over large amounts, and for logs.

**2.** `match` analyses the query as the field was analysed. `term` compares exactly, for `keyword`, numbers and dates.

**3.** A shard is part of an index and a complete search engine. A replica is its copy, for failure and reading.

**4.** Written documents are found only after the next refresh, by default after up to a second.

**5.** `must` if it should influence the order. `filter` for yes or no: faster, cacheable and without points.

**6.** Not at all. Create a new index with the right mapping, copy, switch the alias.

**7.** `search_after` with a unique sort order and a point in time. Never large values of `from`.

**8.** By size, 10–50 GB per shard, and by expected growth. Rather a few large ones, since each search asks all of them.

**9.** No transactions, no constraints, delayed and occasionally out of step. It must be possible to rebuild it from the database.

</details>
