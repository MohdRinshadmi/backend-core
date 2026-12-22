# Search in Your Database — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Search as you type
Suggestions under 50 ms on every key press for a million titles. Compare `ca:*`, trigrams and a table of beginnings of your own.

## 2. Two languages
Articles in German and English in one table. The search should use the rules of the article's language. How do you find out the language of the *query*?

## 3. Facets in SQL
"Brand: Asics (214), Nike (180)" next to the hits, for four facets at once, without running the search four times.

**Hint:** `GROUPING SETS`, or a CTE with `MATERIALIZED`.

## 4. Where is the limit?
Load 5 million articles from the Wikipedia dump into Postgres. Measure size of the index, speed of writing and searching. At which point would you change?
