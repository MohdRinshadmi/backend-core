# Eviction Policies — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Memory is full. Which entry is least likely to be needed again?

## Policies at a glance
| Policy | Remembers | Weak at |
|---|---|---|
| FIFO | Order of arrival | Popular old items |
| LRU | Last use | Scans |
| LFU | Number of uses | Changes of taste |
| Segmented LRU | Seen once, seen again | More settings |
| W-TinyLFU | Approximate frequency + a small recent window | Complexity |

## Segmented LRU in two sentences
New entries go into a small trial area. Only those used a second time move to the protected area, so a scan never reaches it.

## Redis
Samples `maxmemory-samples` keys (5 by default) and evicts the best candidate. LFU counts are approximate, and fade over time (`lfu-decay-time`).

## What trips people up
- Counting entries instead of bytes.
- `volatile-lru` with keys that have no TTL: writes fail when memory is full.
- Evicting one entry, when the new one needs the room of ten.
- JavaScript's `Map`: `set` on an existing key does not change its position. Delete it first.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
