# Scaling Up and Out — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** 2000 / (250 × 0.6) = 13.3 → 14, plus 1 = 15.

**2.** The best value is at √((1 − α) / β). The script finds it and shows that throughput falls after it.

**3.** Sessions, uploads, and the interval, which would run twice. The cache is harmless.

## B. Build

**4.** An interface `SessionStore` with `get`, `set`, `delete`, and a second implementation with Redis or SQL. The routes see only the interface (Module 06, Topic 01).

**5.** Remember the highest wanted number of the last five minutes and only go down to that. Then limit to min and max.

**6.** A row in the database with a unique key `(task, date)`. Whoever can insert it runs the task (Module 04, Topic 06).

**7.** Watch CPU, event loop, waiting for the pool, and CPU of the database while doubling the rate. Write down the number and the resource.

## C. Reason

**8.** The database was already full. Twice as many connections now compete there. Reduce the pools, look at queries, add caches or replicas.

**9.** By the age of the oldest message. And look at the provider's limit: more workers are no use if it accepts only 100 per second.

**10.** Then every crash and every deployment is an outage. Two small instances cost about as much as one medium one.
