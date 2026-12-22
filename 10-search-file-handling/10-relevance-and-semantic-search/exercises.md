# Relevance and Semantic Search — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/relevance.ts`. Why does "both" only reach 0.58 for "warm shoes"?
2. Calculate nDCG@3 by hand for the judgments 1, 3, 0, if there are only these three.
3. Why does a vector search find something even for "asdfgh"?

## B. Build

4. Add weights to `fuse`, and find the best ones for the three queries. Why should you not believe the result?
5. Add a boost for available products. How do you keep it from outweighing the meaning?
6. Replace the hand-made vectors with those of a real model, and compare the table.
7. Implement interleaving for two rankings, with a count of clicks per side.

## C. Reason

8. The new ranking has a better nDCG, but fewer purchases in the A/B test. What can be the reasons?
9. Support demands that product X must be in first place for "jacket". How do you deal with that?
10. Your search has 8% queries without hits. How do you proceed?
