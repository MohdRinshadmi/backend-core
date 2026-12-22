# Relevance and Semantic Search — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does relevance mean in a search?
2. What is an embedding?
3. What is hybrid search?

## Intermediate

4. How do you measure the quality of a search?
5. When is search by words better than by vectors?
6. How does approximate nearest neighbour search work, and what does it cost?

## Advanced

7. What is wrong with clicks as a signal, and how do you correct it?
8. How would you improve the bad search of a shop, step by step?
9. How do you change the embedding model in operation?

---

## Answer sketches

<details><summary>Show</summary>

**1.** How well a hit fits what the user needs, and so also the order of the hits.

**2.** A vector that a model calculates from a text. Similar meaning lies close together.

**3.** Searching by words and by vectors, with the results combined, usually by rank.

**4.** Offline with judged queries and nDCG, online with clicks, purchases, searches without hits, and interleaving or A/B tests.

**5.** With exact terms: names, article numbers, error codes, rare technical terms. And when the result has to be explainable.

**6.** It looks only at a part of the vectors, through groups (IVF) or a net of neighbours (HNSW). It costs recall, which can be set by a parameter and must be measured.

**7.** Higher places are clicked more, regardless of quality. Divide by the probability that the place is seen at all, or use interleaving.

**8.** Measure, look at the most frequent queries and those without hits, put the analysis right, weight the title, synonyms, exact hits, availability. Only then vectors and reranking, each with a comparison.

**9.** A second column or index, calculate everything anew in a job, compare with the judgment list, switch queries and documents at the same time, and keep the old one for going back.

</details>
