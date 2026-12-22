# Circuit Breakers and Bulkheads — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Without one, all of them. With one, only those until it opens, and then single tests.

**2.** See the lesson. Four arrows: closed → open, open → half-open, half-open → closed, half-open → open.

**3.** With two requests at night, one failure would be 50%, and it would open for nothing.

## B. Build

**4.** A ring of 20 results. Full and more than half errors → open. On closing, empty it.

**5.** `pause = min(5 min, 30 s × 2ᵏ)`, with jitter. `k` is reset when it closes.

**6.** Store every successful answer with its time. In case of error return it, marked as old, up to a maximum age.

**7.** Let one hang, send 100 requests to it and then 10 to another route. Those must be as fast as before.

## C. Reason

**8.** The service copes with tests but not with the full load. Let more through gradually after closing, and solve the cause there.

**9.** Little. Without it nothing works, and there is no fallback. Short timeouts, a limited pool and load shedding do more.

**10.** 4xx are counted as errors. Only temporary errors may count.
