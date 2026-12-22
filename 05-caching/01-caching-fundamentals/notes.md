# Caching Fundamentals — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Remember expensive answers, and know how old they may be.

## Three questions before adding a cache
1. How often is it read for each time it changes?
2. How old may the answer be?
3. What happens if the cache is empty or gone?

## Think in misses, not hits
| Hit rate | Reaching the database, of 10,000/s |
|---|---|
| 50% | 5,000 |
| 90% | 1,000 |
| 99% | 100 |
| 99.9% | 10 |

## Key design
`version : tenant : entity : id : view`. Sort query parameters, or two spellings of one request become two entries.

## Where to put it
Same for everyone → CDN. Per user → browser or Redis. Tiny and very hot → process memory.

## What trips people up
- The average looks fine while the 1% of misses are very slow. Look at p99.
- Serialising a large object can cost more than the query.
- An in-process cache in ten instances gives ten different answers.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
