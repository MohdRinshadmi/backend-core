# Indexing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Write a B-tree
Implement insert, search and range scan with pages of 4 keys. Print the height for 1,000, 10,000 and 1,000,000 keys.

**Hint:** split a full page in the middle and push the middle key up.

## 2. Index advisor
Take ten queries and a schema. Propose the smallest set of indexes that serves them all, then prove it with plans.

## 3. Cost curve
Measure insert time and database size with 0, 1, 2, 5 and 10 indexes. Draw the graph.

## 4. Search box
Make `LIKE '%term%'` fast on a million names. Compare a scan, SQLite FTS5 or Postgres trigrams, and index size.
