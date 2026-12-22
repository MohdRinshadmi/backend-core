# Memory and Streams — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Pass on instead of collecting. And let the slowest set the speed.

## Choosing a tool
| Task | Tool |
|---|---|
| File to response | `pipeline(createReadStream, res)` |
| Change every row | async generator in `pipeline` |
| Lines | `readline`, or your own splitter |
| Web standard (`fetch`) | `Readable.fromWeb(res.body)` |
| Large query | `pg-cursor`, `pg-query-stream`, `COPY` |

## highWaterMark
The size of the buffer from which `write()` returns `false`. 64 kB for most, 16 objects in object mode. It is advice, not a limit: ignoring it fills memory.

## Reading memory
`heapUsed` objects · `external` + `arrayBuffers` buffers · `rss` everything

## Finding a leak
1. Same load for 30 minutes. Does memory rise after each collection?
2. Snapshot, load, second snapshot.
3. Compare: which class has grown, and who holds it ("retainers")?

## What trips people up
- A consumer that stops reading keeps the connection open. Use timeouts.
- `Content-Length` can be missing or wrong. Count for yourself.
- A `WeakMap` helps if data belongs to an object and should disappear with it.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
