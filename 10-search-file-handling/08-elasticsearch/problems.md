# Elasticsearch — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Scores per shard
Show with the script that the same text has different points in two shards. From how many documents on does it no longer matter? What does `dfs_query_then_fetch` do?

## 2. Search for a shop
With facets for brand, price range and size, multiple choice, and numbers that make sense if something has been chosen. Compare with a shop you know.

## 3. Against overload
Find three queries that bring a small cluster to its knees. Write a guard in your API that refuses them.

**Hint:** wildcards at the beginning, deep pages, aggregations over fields with millions of values.

## 4. Comparison
The same 500,000 documents in Postgres, Elasticsearch and Meilisearch: time to set up, memory, speed, quality of the first five hits for 20 queries.
