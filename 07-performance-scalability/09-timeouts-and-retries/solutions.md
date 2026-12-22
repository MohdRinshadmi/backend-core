# Timeouts and Retries — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Without it, all clients return in the same moment, so the peak stays as high as the first one. With it, they spread over the whole period.

**2.** With few errors the 10% is enough for all repetitions. In a complete failure it is used up at once, and only the first attempts remain.

**3.** 9 s plus pauses. Hence an overall deadline.

## B. Build

**4.** For 429 and 503, read the header (seconds or a date), wait at least that long, but give up if it exceeds the deadline.

**5.** Start the first. If it has no result after `afterMs`, start a second one. `Promise.any` takes the first success, and then abort the other.

**6.** Header `x-deadline-ms` with the remaining milliseconds. The receiver builds an `AbortSignal.timeout` from it, and answers 504 at once if it is already 0 or below.

**7.** Look for `fetch(`, HTTP clients, database, Redis, mail. For each, write down the timeout, the number of attempts and who repeats.

## C. Reason

**8.** Metastable failure. The retries alone keep it overloaded. Throttle traffic, and let it return slowly.

**9.** The user gets a 504, and the service goes on working for nothing. The inner one must be shorter.

**10.** Only for quick reading on replicas, with a limit. If the tail comes from overload, hedging adds to it.
