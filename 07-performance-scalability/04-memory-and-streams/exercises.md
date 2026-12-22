# Memory and Streams — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/streams.ts`. How much is in the buffer with and without backpressure?
2. Why does `"ü"` sometimes become `"��"`?
3. What happens with `a.pipe(b)` if `b` is closed by the user?

## B. Build

4. Write an async generator that turns portions into lines.
5. Import a CSV with a million rows into a database in batches of 1,000.
6. Build an endpoint for exporting all orders as gzipped NDJSON.
7. Build a leak on purpose and find it with DevTools.

## C. Reason

8. An export breaks off in the middle. The status 200 has already been sent. How does the receiver notice?
9. A container with 512 MB is killed although the heap is only 200 MB. Why?
10. A service is restarted every night because memory grows. Is that acceptable?
