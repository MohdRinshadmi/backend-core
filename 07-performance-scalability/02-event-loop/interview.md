# The Event Loop — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the event loop?
2. Is Node single-threaded?
3. What is blocking code?

## Intermediate

4. Microtasks and macrotasks?
5. How do you recognise a blocked loop in production?
6. What runs in libuv's thread pool?

## Advanced

7. How would you handle a 300 ms calculation per request?
8. Why might `dns.lookup` slow down file access?
9. When is `setImmediate` in portions better than a worker?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The loop that takes callbacks that are ready and runs them one after another on the main thread.

**2.** Your JavaScript is, unless you use workers. libuv has threads for files, zlib and crypto.

**3.** Code that calculates for a long time or waits synchronously, so that no other callback can run.

**4.** Microtasks (promises) are all completed after each callback. Macrotasks (timers, I/O, immediates) run in their phase, one after another.

**5.** From the delay of the event loop, its utilisation, and from all routes slowing down at the same time.

**6.** File system, `dns.lookup`, zlib and asynchronous crypto functions. Network I/O does not.

**7.** Ask if it can be avoided or cached. Otherwise a pool of workers with a limited queue, or a separate service.

**8.** Both use the same pool with four threads. Slow DNS answers occupy it.

**9.** With short total times or if the data is large and expensive to copy. The calculation still costs the main thread its time, and throughput falls. With heavy work, a worker is better.

</details>
