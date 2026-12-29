# Test Data and Isolation — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It fails if either of two earlier tests ran first (both add items to the cart). The others are affected by fewer of the changes.

**2.** They only read the name, and no test changes the name.

**3.** Ages 10 to 17 are 8 values of 70, about 11.4%.

## B. Build

**4.** `const item = (over = {}) => ({ sku: "mug", price: 10, ...over })`, then `customer({ cart: [item({ price: 50 })] })`.

**5.** No: worker threads share one process, so `process.pid` is the same in all of them. Use `threadId` from `node:worker_threads`, or a UUID. With separate processes (as `node --test` uses per file), the pid works.

**6.** Use the course's seeded `random` with a seed from `Date.now()` or an environment variable. On failure, print both so the case can be replayed with the same seed.

**7.** A class that holds a partial customer, with methods that set fields and return `this`, and `build()` that merges with the defaults.

## C. Reason

**8.** Shared data and state between tests in different files: fixed emails and IDs, a shared database without isolation, global singletons, files at fixed paths, fixed ports.

**9.** Read-only reference data, yes. Data that tests change, no: it creates order dependence. Seed the shared read-only part once, and let each test create what it changes.

**10.** To find inputs you did not think of, on purpose, through property-based tests with seeds and shrinking (Topic 09). Not in fields an example test depends on.
