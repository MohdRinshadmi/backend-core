# Pagination, Filtering and Sorting — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why paginate?
2. Offset or cursor pagination?
3. What should a list response contain besides the data?

## Intermediate

4. Why does offset slow down?
5. Which index does keyset pagination need?
6. How do you prevent injection in sorting?

## Advanced

7. How do you paginate over a sharded database?
8. How do you paginate search results ranked by relevance?
9. How can you give a fast total?

---

## Answer sketches

<details><summary>Show</summary>

**1.** To limit memory, time and bandwidth for the server, the database and the client.

**2.** Offset skips a number of rows. A cursor continues after a given row.

**3.** A next cursor or page information, and whether more exists.

**4.** The database must produce and throw away all skipped rows.

**5.** One on the filter columns, then the sort columns, then the unique tiebreaker.

**6.** Map allowed names to fixed SQL fragments.

**7.** Ask each shard for the next N after the cursor, merge them, and return N. The cursor may hold a position per shard.

**8.** Scores change and tie. Use the search engine's point-in-time snapshot with `search_after`, and limit the depth.

**9.** Planner estimates, a maintained counter, a cached count, or a limited count such as `SELECT count(*) FROM (… LIMIT 1001)`.

</details>
