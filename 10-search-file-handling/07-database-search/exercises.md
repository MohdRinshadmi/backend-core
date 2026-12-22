# Search in Your Database — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/db-search.ts`. Why is "Toy" in first place without weights?
2. Why does the search for `cafe` find "Café table" in the full text, but not with LIKE?
3. Why are there two entries in the update trigger?

## B. Build

4. Port the table and the search to Postgres with a generated column.
5. Add a filter by stock and a page number with a fixed order.
6. Build the suggestion "Did you mean" with `pg_trgm` on a list of real words.
7. Measure LIKE and full text with 1,000, 50,000 and 500,000 rows. How do they grow?

## C. Reason

8. Users complain that new products can only be found after a minute. The search runs in Postgres on a read replica. What is the reason?
9. The search is fast for "lawnmower" and slow for "black". Explain it, and name a remedy.
10. Your boss wants Elasticsearch because "everybody has it". You have 200,000 articles and one database server. What do you reply?
