# Search in Your Database — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** "car" occurs three times in a short text. BM25 counts frequency and length, and without weights it does not know that a title matters more.

**2.** `remove_diacritics` turns "é" into "e" in both index and query. LIKE compares the characters exactly.

**3.** FTS5 must first take out the old words, for which it needs the old text, and then enter the new ones. A single "replace" does not exist here.

## B. Build

**4.** `ALTER TABLE … ADD COLUMN search tsvector GENERATED ALWAYS AS (…) STORED`, a GIN index, and `websearch_to_tsquery`. Triggers are no longer needed.

**5.** `WHERE … AND stock > 0 ORDER BY rank DESC, id LIMIT 20 OFFSET $n`. Without `id` the order would vary between rows with the same points.

**6.** A table `words(word, frequency)`, filled with `ts_stat` on a `simple` vector, and a trigram index. Sort by similarity, then frequency.

**7.** LIKE grows in proportion to the number of rows. Full text only grows with the number of hits.

## C. Reason

**8.** Not at the index, which belongs to the transaction. The replica lags behind (Module 04, Topic 10).

**9.** "black" occurs in very many rows, and all of them have to be ranked. Combine with further conditions, rank only the newest 10,000, or leave the word out of the ranking.

**10.** 200,000 articles are small. Postgres does this with one column and one index, always up to date. Elasticsearch would mean a second system, synchronisation and more operation. Measure first whether something is missing.
