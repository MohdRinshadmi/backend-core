# Topic 06 — How Search Works

> A search engine does not look through your documents. It looked long ago, and wrote down what it found.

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

The **index at the back of a textbook**.

You are looking for "photosynthesis" in a book of 900 pages. You do not read the book. You look at the back: "photosynthesis: 112, 340, 341" (**inverted index**).

Whoever made the index has thought about it. "Photosynthesis" and "photosynthetic" stand under one entry (**stemming**). "The" and "and" do not appear (**stop words**). And if you want both "light" *and* "leaf", you compare two short lists of page numbers.

Which page do you open first? The one on which the word appears five times in a short paragraph, rather than the one where it is mentioned in passing (**ranking**).

## Why not simply LIKE?

`WHERE body LIKE '%shoe%'` has to read every row. No ordinary index helps, as the beginning is unknown. And the results are not good either:

- "car" finds **scar**f.
- "cafe" does not find "café".
- "running" does not find "run".
- There is no "best hit first".

## Step 1: from text to words

```
"The Runners' Cafés: running shoes"
   split → lower case → remove accents → remove stop words → stem
runner · cafe · run · shoe
```

This is called **analysis**. The most important rule of this module: **documents and queries go through the same analysis.** If one is stemmed and the other is not, they never meet.

Each step is a decision:

| Step | Gains | Loses |
|---|---|---|
| Lower case | "Shoe" = "shoe" | "US" = "us" |
| Remove accents | "cafe" finds "café" | In some languages these are different words |
| Stemming | "shoes" = "shoe" | "university" = "universe" with crude rules |
| Remove stop words | Smaller index | "The Who", "to be or not to be" become empty |
| Synonyms | "trainers" finds "sneakers" | Wrong ones bring a lot of rubbish |

It depends on the **language**. German joins words together ("Laufschuh"), Japanese has no spaces. For these there are special analysers.

## Step 2: the inverted index

A table the other way round: not document → words, but **word → documents**.

```
run   → 0, 1, 3, 4
shoe  → 1, 2, 4
cafe  → 3, 7
```

- **Both words**: the intersection of two sorted lists. Start with the shorter one.
- **One of them**: the union.
- **Not**: take away.

From the script, with 20,000 documents: looking through everything took 50 to 75 ms on one laptop, and the index below 0.1 ms, because it touches exactly 28 entries for 28 hits. The effort depends on the number of **hits**, and no longer on the number of documents.

The price is paid when writing: every document is taken apart and entered in many lists. So changes are collected (Topic 08).

**Positions.** For the phrase `"running shoes"` it must be known *where* the words are. "The running of a shoe shop" contains both, but not next to each other. Positions make the index considerably larger.

**Beginnings.** The words of the index are sorted. All with `ru…` stand next to each other and are found by binary search. For this reason `run*` is cheap and `*ing` is expensive.

## Step 3: which one first?

1,000 hits are useless if the best is on page 40. The classic formula is **BM25**, and it consists of three thoughts:

1. **Rare words count more.** In the query "guide zanzibar", "zanzibar" says everything, and "guide" nothing.
2. **Repetition counts less and less.** 16 times the same word brings only twice as many points in the script, and not 16 times.
3. **Long documents get no advantage.** A hit in a short title means more than one in a novel.

```
score = Σ  idf(word) · tf · (k1 + 1) / (tf + k1 · (1 − b + b · length / average))
```

`k1 = 1.2` decides how quickly repetition is saturated, and `b = 0.75` how strongly length counts. The defaults are good. There are far better screws to turn (Topic 10).

The script shows the result:

```
"guide zanzibar": guide zanzibar 3.331  >  zanzibar in a long text 0.38  >  guide ×8 0.079
```

A BM25 score is only good for **comparing within one query**. "0.38" has no meaning of its own, and there is no sensible "minimum score".

## Finding enough, and not too much

- **Recall**: how many of the fitting documents were found?
- **Precision**: how many of those found do fit?

Stemming and synonyms raise recall and cost precision. The trick: find generously, and *sort* strictly. A user hardly minds bad hits on page 3.

## In production

- Don't write your own engine. SQLite, Postgres and Elasticsearch have all this (Topics 07 and 08).
- Look at what the analysis makes of *your* texts: article numbers such as `AB-1200/X`, "C++", names. The standard often takes them apart.
- Record what people search for, and above all **searches without hits**. There is no better list of things to do.

## Common mistakes

- Different analysis for index and query.
- Changing the analysis without building the index anew. The old entries stay as they were.
- Removing stop words although nobody needs the space any more.
- Expecting the engine to understand the meaning. It compares letters. For meaning, see Topic 10.

## Advantages and disadvantages

**Advantages**

- Speed depends on the hits, not on the amount of data.
- Finds other forms of a word, and sorts by importance.
- Well understood, explainable and without a model.

**Disadvantages**

- Writing is more expensive, and the index takes up space.
- Every language needs its own rules.
- Only finds words, not meaning.

## When to use it, and when not

**Use it when**

- People search in texts: articles, products, documents, messages.

**Avoid it when**

- Exact values such as an ID or a status. An ordinary index does that.
- A few hundred rows. `LIKE` or filtering in the browser is enough.

## Interview questions

**What is an inverted index?** A mapping from each word to the list of documents in which it occurs, usually with frequency and position. A search only reads the lists of the words in the query.

**What does BM25 take into account?** How rare a word is, how often it occurs in the document (with saturation), and how long the document is compared with the average.

## Exercises

1. The index is stemmed, the query is not. A user searches for "shoes". What happens?
2. Why is `run*` fast and `*ing` slow?

<details><summary>Answers</summary>

1. No hits. The index only contains "shoe".
2. Words are sorted by their beginning. `*ing` has to look at every word of the index.
</details>

## Summary

Search begins when writing: texts are broken down into words, normalised, and entered in an inverted index. A query goes through the same analysis and then reads only the lists of its words. BM25 sorts by rarity, frequency with saturation, and length. Every step of the analysis is an exchange between finding more and finding more precisely, and changes need a new index.

## Quiz

1. What must be the same for documents and queries?
2. What does the effort of a search depend on?
3. What are positions needed for?
4. Why does the sixteenth repetition count so little?
5. What is the difference between recall and precision?

<details><summary>Quiz answers</summary>

1. The analysis, so the way in which text becomes words.
2. On the length of the lists for the words in the query, not on the number of documents.
3. For phrases, so words that stand next to each other.
4. BM25 is saturated. Otherwise texts stuffed with a word would win.
5. Recall: how much of what fits was found. Precision: how much of what was found fits.

</details>

## Runnable code

- [code/inverted-index.ts](code/inverted-index.ts): A small search engine: from text to words, an inverted index, phrases, prefixes and BM25, compared with looking through everything

---

← [Image Processing](../05-image-processing/) · [Search in Your Database](../07-database-search/) →
