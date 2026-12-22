# Memory and Streams — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Without it, all of it. With it, at most about the highWaterMark plus one portion.

**2.** Its two bytes were in different portions, and each was decoded alone.

**3.** `a` is not closed. The file or connection stays open. With many aborts you run out of file handles.

## B. Build

**4.**

```ts
async function* lines(source: AsyncIterable<Buffer>) {
  const dec = new TextDecoder(); let rest = "";
  for await (const c of source) { const p = (rest + dec.decode(c, { stream: true })).split("\n"); rest = p.pop()!; yield* p; }
  rest += dec.decode(); if (rest) yield rest;
}
```

**5.** Lines → parse → collect 1,000 → `INSERT` with many values in one transaction → next. The `await` on the insert automatically slows down reading.

**6.** `pipeline(rowsFromCursor(), toJsonLines, createGzip(), res)`, with `Content-Type: application/x-ndjson` and `Content-Encoding: gzip`.

**7.** For example, store each request in a module-level array. Two snapshots, "Comparison", sort by delta: `IncomingMessage` grows, and the retainer leads to the array.

## C. Reason

**8.** Destroy the connection, so that the chunked response ends incompletely. Better still, add a final line with the number of rows, or put the finished file into storage.

**9.** Buffers, native memory and thread stacks count as well. Look at `rss` and `external`, and reduce the size of parallel uploads or images.

**10.** As a stopgap. It hides the cause, and with more load it will no longer last until the night. Take the snapshots.
