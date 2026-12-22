# How Search Works — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an inverted index?
2. What does tokenising mean?
3. Why is `LIKE '%word%'` slow?

## Intermediate

4. What is stemming, and what are its disadvantages?
5. How does a phrase search work?
6. What is the idea behind BM25?

## Advanced

7. What must you bear in mind if you change the analysis?
8. How do recall and precision relate to each other?
9. How would you design the search for a forum of programmers?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A list of the documents for each word, created when writing.

**2.** Breaking text into words, usually together with normalising.

**3.** The beginning is unknown, so no sorted index helps, and every row must be read.

**4.** Cutting words back to their stem. It finds more forms, but sometimes joins words that do not belong together.

**5.** Intersect the lists, then check by the positions whether the words are next to each other.

**6.** Points for rare words, for frequency with diminishing returns, and a correction for the length of the document.

**7.** Old entries were created with the old rules. The whole index must be built anew, and queries switched at the same time.

**8.** What finds more usually also finds more wrong things. One finds generously and sorts strictly.

**9.** Analysis that preserves "C++", `foo_bar` and error codes, title and tags with more weight, accepted answers higher, and a record of searches without hits.

</details>
