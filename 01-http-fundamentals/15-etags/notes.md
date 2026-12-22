# ETags — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One label, two uses: **If-None-Match** for reading, **If-Match** for writing.

## The two conversations
```
GET  If-None-Match: "v7"   same → 304, nothing sent      different → 200 + new body
PUT  If-Match: "v7"        same → write                  different → 412
```

## Where the value comes from
1. A version column: cheapest and exact.
2. `updated_at`: fine if precise enough.
3. A hash of the body: always works, costs CPU.

## Strong and weak
- Strong `"abc"`: identical bytes. Needed for `If-Match` and `Range`.
- Weak `W/"abc"`: same meaning. Enough for `If-None-Match`.

## What trips people up
- The quotes are part of the value.
- 304 saves bandwidth, not latency.
- Checking in code and then writing leaves a gap. Use `WHERE version = ?`.
- A proxy that compresses may weaken or remove your ETag.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
