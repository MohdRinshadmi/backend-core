# Cache Invalidation — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Every copy needs an answer to: "Who tells you when you are wrong, and how long may that take?"

## Order of attempts
1. TTL only.
2. TTL + delete on write.
3. TTL + versioned namespace or tags.
4. TTL + CDC.

## Entities, not pages
```
page:team:7 = [42, 43, 44]                  changes when membership changes
user:42, user:43, user:44                   change when that user changes
```
Read the list, then `MGET` the users. One change, one delete.

## Versioned namespace
Reading costs one more lookup. Old entries need a TTL, or they fill the memory. If the version key itself is evicted, use a time as the new version and never restart at 0: old entries would come back to life.

## Across layers
database → Redis → CDN. From the inside out, or an outer layer refills itself with old data.

## What trips people up
- Deleting before COMMIT.
- Filling the cache from a lagging replica right after the delete.
- Relying on Pub/Sub alone: an instance that was reconnecting misses the message.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
