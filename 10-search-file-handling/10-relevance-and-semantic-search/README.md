# Topic 10 — Relevance and Semantic Search

> "The search is bad" is a feeling. Make a number out of it, and then improve the number.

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

**Two people in a bookshop.**

One knows every title by heart. If you ask for "ISBN 978-3-16", they have it in a second. If you say "something sad with the sea", they shake their head: no title is called that (**search by words**).

The other has read everything. "Something sad with the sea?" They bring you five fitting books. But if you want exactly volume 3 and not volume 2, they say: "They are nearly the same", and bring volume 2 (**search by meaning**).

You ask both, and take what is high on both lists first (**hybrid search**).

And whether the advice has got better? You do not ask the staff that. You have a list of 50 questions with the right books, and check once a month (**judgment list**).

## First measure

Without measuring, every change helps one query and damages three others, and nobody notices.

**1. Collect queries.** 50 to 200 real ones from the log: frequent, rare, and those without hits.

**2. Judge.** For each query, people judge the hits: 3 = perfect, 2 = good, 1 = roughly, 0 = wrong.

**3. Calculate.** The usual measure is **nDCG@k**: points for good hits, more at the top than at the bottom, divided by the best possible order. 1 is perfect.

| Measure | Question |
|---|---|
| Precision@5 | How many of the first five are good? |
| Recall@100 | Are the good ones there at all? |
| MRR | In which place is the first good one? |
| **nDCG@10** | Are the best at the top? |

Run it in the pipeline like a test. Then "title five times instead of three times" becomes a number instead of a discussion.

## The simple things first

Most gains are not a matter of models:

1. **Title more than text** (Topic 07).
2. An **exact hit** on name or article number right to the top.
3. **Synonyms** from the list of searches without hits.
4. Signals from the business: available, popular, new. Multiplied, and dampened (`log`), so that a bestseller does not win every query.
5. Tolerance for typing errors only if the exact search finds little.

## Search by meaning

"Warm shoes" does not contain a single word from "Cosy felt slippers". A search by words cannot find them.

An **embedding model** turns a text into a list of numbers, such that texts with similar meaning lie close to each other. Searching then means: calculate the query as a vector, and find the nearest ones (cosine similarity).

The script has a toy version with four hand-made "meanings". The numbers therefore **prove nothing** about real models. They show typical strengths and weaknesses:

| nDCG@5 | "warm shoes" | "X200" | "running shoes" | Average |
|---|---|---|---|---|
| Words | 0.04 | **1.00** | 0.92 | 0.65 |
| Meaning | **0.96** | 0.52 | 0.97 | 0.82 |
| Both | 0.58 | 1.00 | 0.97 | 0.85 |

For the model number X200, the search by meaning brings X300 and X210 first: nearly the same. For names, numbers, codes and rare technical terms, words are better. Combining both is rarely the best for a single query, but has no complete failures.

## Combining both

The points cannot be added up: BM25 delivers 0 to 30, cosine 0 to 1. **Reciprocal rank fusion** uses only the places:

```ts
points(d) = Σ 1 / (60 + place of d in list i)
```

Simple, without tuning, hard to beat. Elasticsearch, OpenSearch and others have it built in. (Check the licence: with Elastic, RRF belongs to the paid version.)

**Reranking**: the best 50 of both go to a slower model that reads query and text together, and sorts them anew. That usually brings more than a better embedding, and costs 50–300 ms.

## Many vectors

Comparing exactly means: calculate all of them. With 100,000 vectors that is fine, with 100 million not. **Approximate** methods (ANN) look at only a part. The script divides 20,000 vectors into 100 groups, and searches only the nearest:

| Searched groups | Vectors compared | Of the true top 10 found |
|---|---|---|
| 1 | 225 | 37% |
| 5 | 1,006 | 69% |
| 20 | 3,968 | 93% |
| 100 | 20,000 | 100% |

That is **IVF**. The most common one is **HNSW**, a net in which you move from neighbour to neighbour. All have this one slider: **speed against recall**. Measure your recall against the exact search. Nobody reports an error if something is missing.

**Filters are tricky.** "The 10 nearest, and then only those in stock" may leave 0. Filters must work *during* the search. In pgvector, `hnsw.iterative_scan` helps from version 0.8.

## In practice with Postgres

```sql
CREATE EXTENSION vector;
ALTER TABLE products ADD COLUMN embedding vector(1024);
CREATE INDEX ON products USING hnsw (embedding vector_cosine_ops);
SELECT id FROM products ORDER BY embedding <=> $1 LIMIT 20;
```

Up to some million vectors, you need no separate vector database.

**Pay attention to:**

- Query and documents must come from the **same model**. A new model means: calculate *everything* anew (as with a new mapping, Topic 09).
- Divide long texts into sections of a few hundred words. One vector for 50 pages says nothing.
- Store with each vector the model and the hash of the text. Then only what has changed is calculated.
- Embeddings are created in a job, not in the request (Module 09).
- Texts go to whoever runs the model. Is that permitted?

Retrieving passages in this way and giving them to a language model as context is called **RAG**. Its quality depends above all on the search, hence on everything in this topic.

## Clicks

Clicks are judgments for free, but they **lie**. Whatever is at the top gets clicked, as hardly anybody looks further down. In the script, place 2 gets one and a half times the clicks of place 1, although the product there is three times as good. Place 3 gets less than a third of them, although its product is exactly as good as the first. Only after dividing by attention does that become visible.

If you learn from raw clicks, you confirm the current order for ever.

More reliable: **interleaving**. Mix the results of the old and the new ranking in one list, and count whose hits are clicked. That needs far fewer users than an A/B test.

And look at what comes after the click: did they buy, or were they back after three seconds?

## In production

- Four numbers on the dashboard: share of searches without hits, share without a click, place of the first click, duration p95.
- Look through the 20 most frequent queries by hand once a month. It takes half an hour and is always worth it.
- Keep the reason for a score retrievable (`explain`). Somebody will ask why product X is not at the top.
- Boosts "for marketing" get an expiry date.

## Common mistakes

- Changing the ranking on demand from whoever complained last.
- Replacing the search by words with vectors, and article numbers can no longer be found.
- Showing a vector search's hits with no minimum. It **always** finds something, even for "asdfgh".
- Testing on the same queries you tuned with.

## Advantages and disadvantages

**Advantages**

- Improvements can be proved.
- Meaning finds what words miss, also across languages.
- Combined, there are hardly any complete failures.

**Disadvantages**

- Judging is work and must be renewed.
- Embeddings cost calculation, storage and dependence on a model.
- Results by meaning are hard to explain.

## When to use it, and when not

**Use it when**

- Measuring: as soon as search matters to your users.
- Semantics: people describe what they need, instead of naming it.

**Avoid it when**

- Semantics for codes, names and exact filters alone.
- The basics such as title weight and synonyms are still missing.

## Interview questions

**How do you find out whether a change improves the search?** With a list of judged queries and nDCG@10 before and after, and then online by interleaving or an A/B test with clicks and purchases.

**What is hybrid search?** Search by words and by vectors at the same time, combined by rank, for example with RRF. Words find exact terms, vectors the meaning. Together they cover each other's weaknesses.

## Exercises

1. The judgments for the first three hits are 0, 3, 3. Another ranking delivers 3, 3, 0. Which has the better Precision@3, and which the better nDCG@3?
2. After changing the embedding model, only new products were calculated with the new one. What happens?

<details><summary>Answers</summary>

1. Precision@3 is the same (2 of 3). nDCG is better for the second, as the good ones are at the top.
2. Vectors of two models cannot be compared. The hits are more or less random for the old products. Everything must be calculated anew, and only then switched.
</details>

## Summary

Measure before you improve: real queries, judgments by people, nDCG. Then first the simple things: title, exact hits, synonyms, availability. Search by meaning finds what words miss, but fails with numbers and names, so combine both by rank. Approximate vector search exchanges accuracy for speed, so measure its recall. And correct clicks for the place in which something stood.

## Quiz

1. What does nDCG reward?
2. Why can you not add the points of BM25 and cosine?
3. Where does search by meaning typically fail?
4. What does an approximate vector search give up?
5. Why are raw clicks a poor judgment?

<details><summary>Quiz answers</summary>

1. Good hits at the top.
2. They have different scales. So combine by place, as RRF does.
3. With exact names, numbers and codes.
4. A part of the true nearest neighbours, so recall.
5. What is at the top is clicked more often, whether it is good or not.

</details>

## Runnable code

- [code/relevance.ts](code/relevance.ts): Measuring with nDCG, searching by words, by meaning and by both, what clicks reveal and conceal, and approximate search over 20,000 vectors

---

← [Keeping the Index in Sync](../09-keeping-the-index-in-sync/) · [Module index](../) →
