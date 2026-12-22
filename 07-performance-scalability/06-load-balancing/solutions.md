# Load Balancing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It still gets a quarter of the requests and cannot keep up, so its queue grows. These requests fill the entire tail.

**2.** Both avoid the slow server. Two random candidates are enough to make a long queue very unlikely.

**3.** Neither liveness nor restart. Restarting does not bring Redis back. Answer with what works without it.

## B. Build

**4.** Keep an index, and try at most `n` servers from there, until one is healthy. If none is, use all (panic mode).

**5.** Smooth weighted round robin: add its weight to each server's current value, take the highest, and subtract the total from it.

**6.** Counter per server, reset by success. `excludedUntil = now + 10 s × 2ᵏ`. Never exclude more than half of them.

**7.** SIGTERM → `/ready` 503 → wait → `server.close()`. Check with a load test that all answers are 200.

## C. Reason

**8.** The process ends while the balancer is still sending to it, or while requests are running. Add the waiting time and the graceful shutdown.

**9.** The database was in the liveness check. All restarted at once, with empty caches and a wave of new connections.

**10.** Each knows only its own connections. Several choose the same server. Power of two choices reduces this.
