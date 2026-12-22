# Topic 04 — Memory and Streams

> Do not load what you only want to pass on. With streams, a 10 GB file needs a few megabytes of memory.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**Moving water** from a lake to your garden.

With buckets into a bath, and then from the bath to the garden, you need a bath as large as all the water (**readFile**). With a **hose**, you need only a hose, and the first drop arrives at once (**stream**).

If the garden cannot absorb it so quickly, you turn down the tap (**backpressure**). Without a tap, you flood the house.

Cutting the water into pieces of one litre does not care where a fish is. Anyone who needs whole fish has to put the halves together (**lines and characters at the borders**).

A **leak** is the opposite: a bath that is filled a little every day and never emptied. It takes weeks, but one day it overflows.

## The problem

```ts
const data = await fs.readFile("export.csv");   // 2 GB in memory
res.end(data);                                   // with ten users at once: 20 GB
```

## Streams

```ts
import { pipeline } from "node:stream/promises";
await pipeline(fs.createReadStream("export.csv"), zlib.createGzip(), res);
```

Data flows in portions of usually 64 kB. Memory stays constant, and the first bytes arrive at once.

| Kind | Example |
|---|---|
| Readable | File, request, query result |
| Writable | File, response |
| Transform | gzip, encryption, your own function |
| Duplex | TCP socket |

## Backpressure

The disk delivers 500 MB/s, the user's phone takes 1 MB/s. Where does the rest go? Without control, into your memory.

`write()` returns `false` when the buffer is full. Then you must wait for `drain`. **`pipeline` does that for you.** It also destroys all streams if one fails. The older `a.pipe(b)` respects backpressure but not errors: if the user aborts, the file stays open.

```ts
if (!res.write(chunk)) await once(res, "drain");   // by hand
```

## Portions end anywhere

A portion can end in the middle of a line, and even in the middle of a character (`ü` has two bytes in UTF-8, emoji four).

```ts
for await (const line of readline.createInterface({ input: stream })) …   // whole lines
const decoder = new TextDecoder(); decoder.decode(chunk, { stream: true }); // whole characters
```

## Async iterators: the simplest way

```ts
await pipeline(
  fs.createReadStream("users.ndjson", "utf8"),
  async function* (source) { for await (const line of lines(source)) yield JSON.stringify(anonymise(JSON.parse(line))) + "\n"; },
  fs.createWriteStream("out.ndjson"),
);
```

## Where memory goes

- **Heap**: your objects. The limit depends on the machine and can be set with `--max-old-space-size`.
- **External memory**: buffers. They do not count towards this limit, but do count towards the limit of the container.
- `rss`: everything that the process occupies.

**Memory leaks** in Node are nearly always one of four:

1. A `Map` used as a cache without a limit.
2. Event listeners that are added for each request and never removed.
3. Timers that are never cleared.
4. Closures that hold on to a large object.

**Finding them:** `heapUsed` rises after each garbage collection, for hours. Take two heap snapshots, some time apart, and compare in DevTools what has grown.

## In production

- Set the limit of the heap to about 75% of the container's memory. Otherwise the kernel kills the process with no message (exit code 137).
- Limit the size of inputs, *while* reading and not only by `Content-Length`.
- Large database results: cursor or `COPY`, not `SELECT *` into an array.
- Once the response has started, the status code is sent. If an error occurs, only breaking the connection is left, so that the receiver notices.

## Common mistakes

- `body += chunk` with a buffer: characters at the border are destroyed.
- `for await (…) { results.push(x) }`: a stream that again ends up completely in memory.
- `write()` in a loop without paying attention to the return value.
- `pipe()` without error handling.

## Advantages and disadvantages

**Advantages**

- Constant memory, however large the data.
- The first bytes arrive early.
- Steps can be combined like building blocks.

**Disadvantages**

- Harder to debug than an array.
- Errors can come after half of the data has been sent.

## When to use it, and when not

**Use it when**

- Files, exports, imports, proxies, logs, video.
- Anything whose size is not limited.

**Avoid it when**

- Small JSON responses. 50 kB does not need a stream.
- Calculations that need all the data at once, such as sorting.

## Interview questions

**What is backpressure?** The receiver's signal to the sender to slow down, because its buffer is full. Without it, the data in between piles up in memory.

**`pipe` or `pipeline`?** `pipeline`. It passes errors on, cleans up all streams, and gives you a promise.

## Exercises

1. An export has ten million rows. Which parts of the chain must be streams?
2. `heapUsed` is constant, but `rss` grows. Where do you look?

<details><summary>Answers</summary>

1. All: cursor at the database, conversion into CSV, compression, response. A single array in between spoils it.
2. At buffers, native modules (images, for example) and fragmentation.
</details>

## Summary

Stream data that is only passed on or handled row by row. Use pipeline, because it respects backpressure, passes on errors and cleans up. Portions can end in the middle of lines and characters. Leaks are mostly unlimited maps, listeners and timers: compare heap snapshots. Set the heap limit below the container's limit.

## Quiz

1. What does `write()` returning `false` mean?
2. What does `pipeline` do that `pipe` does not?
3. Why is `body += chunk` wrong with buffers?
4. What is the most common memory leak?
5. What does exit code 137 usually mean?

<details><summary>Quiz answers</summary>

1. The buffer is full: wait for `drain`.
2. It passes on errors and closes all streams.
3. A character can be split over two portions, and is destroyed.
4. A map or array that only ever grows.
5. The process was killed, mostly because the container's memory was used up.

</details>

## Runnable code

- [code/streams.ts](code/streams.ts): Memory with and without backpressure, pipeline with errors, lines and characters across borders, and a limit while reading

---

← [Worker Threads and Cluster](../03-workers-and-cluster/) · [Scaling Up and Out](../05-scaling/) →
