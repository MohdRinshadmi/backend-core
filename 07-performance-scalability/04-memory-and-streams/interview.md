# Memory and Streams — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a stream?
2. Why use streams?
3. Which kinds are there?

## Intermediate

4. What is backpressure, and how does Node show it?
5. How do you deal with errors in a chain?
6. How do you find a memory leak?

## Advanced

7. How would you export 50 million rows?
8. What happens with a very slow client?
9. How do you set memory limits in containers?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Data that is handled in portions, without being in memory completely.

**2.** Constant memory, and an earlier first byte.

**3.** Readable, Writable, Duplex and Transform.

**4.** The receiver cannot keep up. `write()` returns `false` and later `drain` is emitted. `pipeline` handles both.

**5.** `pipeline` from `stream/promises` with `try/catch`. It destroys all the streams involved.

**6.** Watch the heap under constant load, compare snapshots, and follow the retainers to whatever is holding the objects.

**7.** Cursor or `COPY`, conversion and compression as streams, as a background job into object storage, and then a link. A long open HTTP response breaks too easily.

**8.** Backpressure reaches back to the database: the cursor and transaction stay open. Use timeouts, a minimum speed, or write to a file first.

**9.** `--max-old-space-size` to about 75% of the limit, so that Node collects garbage in time, with space left for buffers and native memory.

</details>
