# Search in Your Database — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. How do you search in texts with Postgres?
2. What is a GIN index?
3. What is `LIKE` not suitable for?

## Intermediate

4. How do you weight title and text differently?
5. How do you keep the search index up to date?
6. How do you process what users type in?

## Advanced

7. How do you implement tolerance for typing errors?
8. What are the limits of full-text search in Postgres?
9. How do you decide between the database and a search server?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A generated `tsvector` column, a GIN index, and `websearch_to_tsquery` with `@@`, sorted by `ts_rank_cd`.

**2.** An inverted index: each value points to the list of rows that contain it. Also for arrays and `jsonb`.

**3.** Word forms, order by importance, large tables, and everything with a wildcard at the beginning.

**4.** `setweight` with A to D and the weights in `ts_rank`. In SQLite as parameters of `bm25`.

**5.** By a generated column or trigger, in the same transaction. Nothing can get out of step.

**6.** `websearch_to_tsquery`, or split it yourself and quote every word. The syntax of the search is a language of its own.

**7.** `pg_trgm` with an index: words that share enough groups of three letters. As a suggestion, if the normal search finds little.

**8.** No BM25 without extensions, expensive ranking with frequent words, expensive facets, and load on the main database.

**9.** By what is missing. Amount, facets, tuning, languages and load speak for a search server. Being up to date, simplicity and joins speak for the database.

</details>
