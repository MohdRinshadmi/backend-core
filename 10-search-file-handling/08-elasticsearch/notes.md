# Elasticsearch — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Ask all shards, merge the best. Everything else follows from that.

## Mapping
text = search · keyword = filter, sort, facet · often both · `dynamic: strict` · type cannot be changed

## Query
must = points · filter = yes/no · should = bonus · must_not = exclude
match analyses · term does not

## Numbers
refresh 1 s · from + size ≤ 10,000 · 10–50 GB per shard · heap ≤ 50% of memory and about 30 GB · bulk 5–15 MB

## What trips people up
- If `bool` has no `must` or `filter`, at least one `should` has to apply. With them, none has to.
- Facets on `terms` are approximate across several shards (`doc_count_error_upper_bound`).
- `total` is only counted exactly up to 10,000 hits (`track_total_hits`).
- Deleting frees the space only later, when segments are merged.
- An array in a document has no structure: `[{a:1,b:2},{a:3,b:4}]` also matches `a=1 and b=4`. `nested` solves that.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
