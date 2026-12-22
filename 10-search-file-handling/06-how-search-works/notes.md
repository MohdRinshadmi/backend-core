# How Search Works — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Work when writing, so that reading only has to look things up.

## Analysis
split → lower case → accents → (stop words) → stem → (synonyms). Same for both sides.

## Index
word → [(document, frequency, positions)], sorted

| Query | Operation |
|---|---|
| a AND b | intersection, shortest list first |
| a OR b | union |
| "a b" | intersection + neighbouring positions |
| a* | range in the sorted words |

## BM25
rare · often, but saturated · short. k1 = 1.2, b = 0.75

## What trips people up
- Scores of two queries, or of two indexes, cannot be compared.
- "Not" alone is expensive: it returns nearly everything.
- Stemming is not a dictionary. "mice" does not become "mouse". That would be lemmatisation.
- Small documents such as titles need hardly any length correction.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
