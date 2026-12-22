# Module 07 — Performance and Scalability

Performance is how fast one request is. Scalability is what happens to that speed when there are a thousand times more of them. This module covers measuring both, and staying up when the load is higher than you planned for.

**Before you start:** Module 04, Topics 03, 04 and 08, and Module 05. Most slow backends are slow because of queries and missing caches, not because of Node.

**By the end you can:** measure latency honestly, explain what blocks the event loop, spread load over many servers, and build services that slow down gracefully instead of collapsing.

Timings printed by the scripts depend on your machine. The relations between them should not.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Measuring Performance](01-measuring-performance/) | yes |
| 02 | [The Event Loop](02-event-loop/) | yes |
| 03 | [Worker Threads and Cluster](03-workers-and-cluster/) | yes |
| 04 | [Memory and Streams](04-memory-and-streams/) | yes |
| 05 | [Scaling Up and Out](05-scaling/) | yes |
| 06 | [Load Balancing](06-load-balancing/) | yes |
| 07 | [Consistent Hashing](07-consistent-hashing/) | yes |
| 08 | [Rate Limiting](08-rate-limiting/) | yes |
| 09 | [Timeouts and Retries](09-timeouts-and-retries/) | yes |
| 10 | [Circuit Breakers and Bulkheads](10-circuit-breakers/) | yes |
| 11 | [Load Shedding and Backpressure](11-load-shedding/) | yes |

← [Course index](../README.md)
