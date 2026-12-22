# Topic 08 — Elasticsearch

> Many small search engines that together behave like a large one. Most surprises come from this.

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

A **poll in five branches of a library**.

Each branch has its own books and its own catalogue (**shard**). If you ask the head office for the ten best books about sailing, it calls all five. Each names *its* ten best, and the head office picks ten from fifty (**query, then fetch**).

Now you want places 9,991 to 10,000. Every branch has to name 10,000 books, because the head office cannot know which branch has the best ones. It receives 50,000 to show you ten (**deep page**).

If you say instead: "Continue after *Moby-Dick*", each names ten again (**search_after**).

New books are unpacked once per second. Until then, they are in the building but not in the catalogue (**refresh**).

## What it is

A search server with a JSON interface over HTTP, based on the library **Lucene**. **OpenSearch** is a fork by Amazon of the version from 2021 and very similar. Besides searching in texts, it is strong in facets, and often serves as storage for logs (Module 12).

| Word | Meaning |
|---|---|
| Index | Roughly a table |
| Document | A JSON object with an ID |
| Mapping | The schema: which field has which type |
| Shard | Part of an index, a complete Lucene engine |
| Replica | Copy of a shard, for failure and more reading |

## The mapping

```json
PUT /products-v1
{ "mappings": { "dynamic": "strict", "properties": {
    "title": { "type": "text", "analyzer": "english", "fields": { "raw": { "type": "keyword" } } },
    "brand": { "type": "keyword" },
    "price": { "type": "integer" } } } }
```

The most important distinction:

- **`text`** is taken apart into words. For searching.
- **`keyword`** stays whole. For filtering, sorting, facets.

From the script, searching for the brand "New Balance":

| Field and query | Hits |
|---|---|
| `keyword` with `term` | 2, correct |
| `text` with `term` | **0**. The index contains "new" and "balance", but nowhere "New Balance" |
| `text` with `match` | 3, also "Balance Bikes" |

`term` does not analyse the query, `match` does. `term` on a `text` field is the most frequent beginner's mistake.

Without a mapping, Elasticsearch **guesses** by the first document. If that contains `"price": "12"`, the price is a text for ever. So use `"dynamic": "strict"`. The type of an existing field **cannot be changed**. That needs a new index (Topic 09).

## The query

```json
{ "query": { "bool": {
    "must":     [{ "multi_match": { "query": "running shoes", "fields": ["title^5", "body"], "fuzziness": "AUTO" } }],
    "filter":   [{ "term": { "brand": "Asics" } }, { "range": { "price": { "lte": 130 } } }],
    "should":   [{ "term": { "in_stock": true } }],
    "must_not": [{ "term": { "hidden": true } }] } },
  "aggs": { "brands": { "terms": { "field": "brand" } } },
  "size": 20 }
```

| | Has to apply? | Gives points? |
|---|---|---|
| `must` | yes | yes |
| `filter` | yes | **no**, hence faster and cacheable |
| `should` | no, raises the score | yes |
| `must_not` | must not | no |

Everything with a yes or no belongs in `filter`.

`match` means **or** by default: a "running shirt" is a hit for "running shoes", only further down. `"operator": "and"` or `"minimum_should_match": "75%"` is stricter.

**Facets** (`aggs`) count over *all* hits, not only over the page. If a user chooses a brand, the other brands should still be shown with their numbers. `post_filter` does this: it only limits the hits, after counting.

## Near real time

A written document is **stored** at once, but **findable** only after the next *refresh*, by default after one second. In the script: 0 hits, then 4.

(An index in which nobody has searched for 30 seconds does not refresh at all. The next search then waits for it.)

So after "product saved" do not reload the list from the search. Show the saved product directly, or write with `?refresh=wait_for` in this one case. `refresh=true` on each write makes the cluster slow.

## Shards

An index is divided into shards: `hash(_id) % number`. So the number **cannot be changed later** without building a new index.

- A search asks **all** shards. A hundred small ones are slower than two large ones.
- Recommended are 10 to 50 GB per shard. With 3 GB of data: **one**. That is the default.
- Scores are calculated per shard. With few documents, the same text can have different points in two shards.

## Deep pages

`from: 9990, size: 10` with 5 shards, from the script:

| | Hits moved between nodes |
|---|---|
| Page 1 | 50 |
| Page 1,000 with `from` | **50,000** |
| Page 1,000 with `search_after` | 50 |

So from + size is limited to 10,000. For continuing further there is `search_after` with the sort values of the last hit, together with a *point in time* (PIT), so that the index does not change underneath. This is keyset pagination (Module 03, Topic 03). And ask whether anybody needs page 1,000. Google does not offer it either.

## Not a database

- **No transactions**, no joins, no constraints.
- Changing means: writing the whole document anew and marking the old one as deleted.
- It can be rebuilt **from the real database at any time**. Only then may you treat it as carelessly as you would like to.

## In production

- **Never reachable from the internet.** Open clusters have been among the most frequent data leaks for years. Never pass a query from the browser directly, or users determine which fields and tenants they see.
- At least 3 nodes for failures. Half of the memory for the JVM heap, at most about 30 GB, and the other half for the file cache.
- Write with `_bulk`, 5–15 MB per request, and **look at every single answer**: the request is 200 even if 40 documents were refused.
- Set `timeout` and limit wildcards. `*phone*` in a large `text` field can occupy the whole cluster.
- The managed service is usually cheaper than the time for your own operation.

Smaller alternatives that bring good search with few settings: **Meilisearch** and **Typesense**.

## Common mistakes

- `term` on a `text` field.
- Filters in `must`.
- Five shards for 50 MB.
- A field per customer attribute, until the mapping has 10,000 fields (*mapping explosion*). Use `flattened`, or pairs of name and value.
- Using it as the only storage.

## Advantages and disadvantages

**Advantages**

- Fast search, facets and filters over very large amounts.
- Analysis for many languages, synonyms, suggestions, vectors.
- Grows by adding nodes.

**Disadvantages**

- A cluster that needs memory, care and knowledge.
- Always slightly behind the database, and must be kept in step.
- Many settings that can be wrong.

## When to use it, and when not

**Use it when**

- Search with facets and tuning is an important part of the product.
- Logs and events with search in texts.

**Avoid it when**

- Postgres is sufficient (Topic 07).
- As the source of truth.

## Interview questions

**What is the difference between `text` and `keyword`?** `text` is taken apart by an analyser and suits searching. `keyword` stays one value and suits filters, sorting and facets. Often one needs both, as a multi-field.

**Why are deep pages expensive?** Each shard has to deliver its best from + size hits, and the coordinating node sorts all of them. `search_after` continues after the last hit instead.

## Exercises

1. An index has 4 shards. How many hits does the coordinating node receive for `from: 980, size: 20`?
2. A user saves an article, is sent to the list, and does not see it. Why, and what do you do?

<details><summary>Answers</summary>

1. 4 × 1,000 = 4,000.
2. The refresh has not happened yet. Write with `refresh=wait_for` in this case, or show the article from the database.
</details>

## Summary

Elasticsearch distributes an index over shards, asks all of them and merges the best hits. Define the mapping yourself: text for searching, keyword for filters and facets. Everything with yes or no belongs in filter. Written documents can be found after a second, deep pages need search_after, and the number of shards is fixed. Never put it on the internet, and never treat it as the source of truth.

## Quiz

1. What does `term` on a `text` field return, usually?
2. Why does `filter` not cost points?
3. When can a new document be found?
4. Can you change the number of shards?
5. What must you check after `_bulk`?

<details><summary>Quiz answers</summary>

1. Nothing, as the index contains only single, normalised words.
2. It answers only yes or no. This makes it faster, and the result can be cached.
3. After the next refresh, by default within a second.
4. Not in the existing index, only with a new one (or split/shrink in fixed steps).
5. `errors` and the status of every single document.

</details>

## Runnable code

- [code/mini-es.ts](code/mini-es.ts): A small Elasticsearch with text and keyword fields, bool queries, facets, refresh, several shards, and the price of deep pages

---

← [Search in Your Database](../07-database-search/) · [Keeping the Index in Sync](../09-keeping-the-index-in-sync/) →
