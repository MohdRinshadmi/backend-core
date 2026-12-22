# Relevance and Semantic Search — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Judgments → number → change → number. Everything else is taste.

## Order of measures
analysis right → title weight → exact hits on top → synonyms → business signals → hybrid → reranking → learning to rank

## Words or meaning?
| Words | Meaning |
|---|---|
| X200, ISBN, names | "something warm for the feet" |
| explainable | other languages, paraphrases |
| cheap | calculation, storage |
| finds nothing if nothing fits | always finds something |

## Vectors
same model · sections, not books · model + hash stored · filter during the search · measure recall

## What trips people up
- Judgments get out of date with the range of products. Hits that nobody has judged count as 0, and punish new methods unfairly.
- Some models want different prefixes for query and document.
- 1024 dimensions × 4 bytes = 4 kB per row, plus the HNSW index in memory. With 10 million that is more than 40 GB.
- With one's own products, similar size and colour count as "the same". A model trained on general texts does not know your world.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
