# Topic 07 — Search in Your Database

> Before you run a search server: your database already has a search engine, and it is better than its reputation.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

The **librarian in your own library**.

For the first few thousand books you do not need a national library. The librarian who enters each new book writes the card for the catalogue **in the same movement** (**index in the same transaction**). So the catalogue is never out of date.

They know that "shoes" and "shoe" are the same, and that a title weighs more than a footnote (**weights**). If you ask for "baclony", they say: "Do you mean *balcony*?" (**trigrams**).

Only when a million visitors a day want to filter by twelve criteria do you build a separate hall with its own staff (**Elasticsearch**).

## Postgres

```sql
ALTER TABLE products ADD COLUMN search tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(body, '')),  'B')
) STORED;
CREATE INDEX products_search ON products USING gin (search);

SELECT id, title, ts_rank_cd(search, q) AS rank
FROM products, websearch_to_tsquery('english', $1) AS q
WHERE search @@ q
ORDER BY rank DESC, id LIMIT 20;
```

- `tsvector` is the text after analysis. The **generated column** updates itself, without a trigger.
- **GIN** is the inverted index from Topic 06.
- `websearch_to_tsquery` understands what users know from search engines: `"exact phrase"`, `or`, `-without`. It **never** reports a syntax error.
- The language must be given as a constant, or a generated column does not work.

## SQLite

In SQLite it is called FTS5, and the script uses it. A virtual table, kept up to date by three triggers:

```sql
CREATE VIRTUAL TABLE products_fts USING fts5(title, body, content='products', content_rowid='id',
  tokenize='porter unicode61 remove_diacritics 2');
SELECT … FROM products_fts WHERE products_fts MATCH ? ORDER BY bm25(products_fts, 10.0, 1.0);
```

## Better hits than LIKE

From the script:

| Search | LIKE | Full text, title counts 10 times |
|---|---|---|
| `car` | Car charger, **Scarf**, Phone case, Toy | Car charger, Toy, Phone case |
| `cafe` | nothing | Café table |

Without weights, "Toy" would come first for "car", because the word appears three times in its text. **The weight for the title is usually the single most effective setting.**

With 50,000 products and 50 hits, on one laptop: LIKE 7 to 11 ms, full text below 1 ms. LIKE grows with the table, full text with the hits.

## The great advantage

The index belongs to the **same transaction** as the data. In the script, after a rollback the new word is gone from the index as well. With a separate search server, you need the whole of Topic 09 for this.

And you can combine search with everything the database can do, in *one* query: joins, rights per customer, stock, price.

```sql
WHERE search @@ q AND tenant_id = $2 AND price < 100 AND EXISTS (SELECT 1 FROM stock …)
```

## What users type is not query syntax

```
shoes"      c++ -table      title:      NOT      run*
```

Passed on directly to FTS5's `MATCH`, the first four of these five are a **syntax error**, so a 500. In addition, users could use operators you do not want. So take it apart yourself and put each word in quotes. In Postgres `websearch_to_tsquery` does that, and `to_tsquery` does *not*.

That has nothing to do with SQL injection: parameters protect against that, but the *content* of the parameter is a language of its own here.

## While typing

After "phone ca", the last word is unfinished. So search for it as a beginning: `"phone" "ca"*`. In Postgres: `to_tsquery('english', 'phone & ca:*')`, with words you have cleaned yourself, and the same language as in the column.

Wait about 200 ms after the last key, and throw away answers that have been overtaken by a newer query.

## Typing errors

Full text finds "chargre" nowhere. **Trigrams** help: split words into groups of three letters, and count how many they share.

```
chargre → charger 0.45     baclony → balcony 0.33     xylophone → phone 0.33
```

The last one shows the limit: similar letters do not mean a similar word. So **suggest** ("Did you mean …?"), and never replace silently. And the suggestions must come from a list of *unstemmed* words, or you offer "charg".

```sql
CREATE EXTENSION pg_trgm;
CREATE INDEX ON products USING gin (title gin_trgm_ops);
SELECT title FROM products WHERE title % $1 ORDER BY similarity(title, $1) DESC LIMIT 5;
```

This index also makes `ILIKE '%phon%'` fast.

## Excerpts

`ts_headline` and `snippet` return the place with the hit. The text is from users, so it has to be **escaped**. But if you escape afterwards, you also destroy your own `<mark>`. The order: let the database mark with harmless characters, then escape everything, then turn the characters into `<mark>`.

`ts_headline` is slow, since it reads the original text. Apply it only to the 20 rows displayed, not to all hits.

## Where is the limit?

| Works well | Becomes difficult |
|---|---|
| Up to some million documents | Hundreds of millions |
| Filters and sorting | Facets with numbers over many hits ("Asics (214)") |
| One or a few languages | Analysis per language with your own rules |
| Good order by words | Fine tuning with many signals, real BM25 in Postgres |

`ts_rank` does not know how rare a word is in the whole collection. For real BM25 in Postgres there are extensions such as ParadeDB (`pg_search`) and VectorChord-bm25. SQLite's FTS5 has it built in.

A frequent word is the hardest case: if 300,000 rows contain "the", all of them have to be ranked. Limit by other conditions, or only rank the newest.

## In production

- Test with `EXPLAIN (ANALYZE, BUFFERS)` that the GIN index is used.
- GIN makes writing more expensive. Changes are collected at first (`fastupdate`), which sometimes makes a single query slow.
- With several languages, a column with the language per row, and a trigger instead of a generated column.
- Use `unaccent` if "cafe" should find "café". Postgres does not do that by itself.

## Common mistakes

- Calculating `to_tsvector(body) @@ …` in the query without a matching index.
- `to_tsquery` with input from users.
- Introducing Elasticsearch because `LIKE` was slow.
- Sorting by rank without a second key. With equal points the order varies, and pages repeat rows.

## Advantages and disadvantages

**Advantages**

- Never out of date, and no second system.
- Search, filters and rights in one query.
- Covered by your normal backups.

**Disadvantages**

- Load on the main database.
- Fewer possibilities for ranking, facets and languages.
- The syntax differs in each database.

## When to use it, and when not

**Use it when**

- Nearly every application to start with, and most of them for good.

**Avoid it when**

- Search *is* the product, with facets, tuning and great load.
- The database is already at its limit.

## Interview questions

**When is Postgres enough for search, and when do you need Elasticsearch?** Postgres is enough up to some million documents with filters and simple ranking, and is always up to date. I change when facets, tuning by many signals, several languages or the load demand it, not because `LIKE` was slow.

**How do you handle typing errors?** With trigrams: similarity by shared groups of three letters, with an index. I offer the result as a suggestion, as it is sometimes wrong.

## Exercises

1. Why does the search for "the" take so long in a large table, although there is an index?
2. What happens with `to_tsquery('english', $1)` for the input `red shoes`?

<details><summary>Answers</summary>

1. With the `english` configuration, "the" is a stop word and finds nothing. With `simple`, nearly every row is a hit, and all have to be ranked. The index cannot save that.
2. A syntax error, as an operator is missing between the words. `websearch_to_tsquery` or `plainto_tsquery` accept it.
</details>

## Summary

Your database can do full-text search: analysis, inverted index, weights and excerpts. The index belongs to the transaction, so it is always correct, and search can be combined with filters and rights. Clean up input from users, or use `websearch_to_tsquery`. Trigrams help with typing errors, but only as suggestions. Change to a search server when facets, tuning or load demand it.

## Quiz

1. What is a `tsvector`?
2. Why is the index never out of date here?
3. Why does `to_tsquery` not belong together with input from users?
4. What do trigrams compare?
5. In what order do you escape and highlight?

<details><summary>Quiz answers</summary>

1. The text after analysis: stems with positions and weights.
2. It is changed in the same transaction as the data.
3. It has a syntax, and ordinary input leads to errors.
4. How many groups of three letters two words share.
5. Mark with harmless characters, escape, then turn these into `<mark>`.

</details>

## Runnable code

- [code/db-search.ts](code/db-search.ts): LIKE against full text, weights, an index in the same transaction, input from users, typing errors and excerpts with highlighting

---

← [How Search Works](../06-how-search-works/) · [Elasticsearch](../08-elasticsearch/) →
