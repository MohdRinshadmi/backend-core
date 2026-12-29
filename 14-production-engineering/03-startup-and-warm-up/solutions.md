# Startup and Warm-up — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The load balancer only starts routing after the first readiness poll that sees 200, after the 400 ms of initialisation. The ungated run gets traffic from the first poll.

**2.** The 200 requests also ask for less popular products (the long tail), and several concurrent requests for the same missing key each count a miss before the first fills the cache.

**3.** All 50 retry in the same second every time, and 50 > 15, so every second is an overload and every attempt fails. Nothing ever breaks the synchronisation.

## B. Build

**4.** 40 pods × pool 10 = 400 client connections to PgBouncer (below 2,000), PgBouncer holds 200 server connections: 0 refused. In transaction pooling, session features (prepared statements by name, `SET`, advisory locks) need care.

**5.** On the pool's `error` event set `ready = false` and start `connectWithBackoff`; set `ready = true` after it succeeds. Liveness stays 200: restarting will not fix the database.

**6.** Delay = `base/2 + random() × base/2`. Still spreads attempts, a little slower to recover than full jitter, but with a guaranteed minimum wait.

**7.** Misses arrive over a longer time, so the database sees a fraction of the burst, while the cache fills from the instance's share of traffic.

## C. Reason

**8.** Its own hard dependency, cautiously: if the database is down for everyone, every pod goes unready and the service returns nothing instead of errors. Many teams check the database only at startup, and rely on circuit breakers afterwards (Module 11, Topic 05).

**9.** Slow rollouts, slow autoscaling (load grows faster than capacity arrives), slow recovery. Use a startup probe, profile startup, load lazily what is not hot, move heavy precomputation to a build step or a shared cache.

**10.** 40 pods × 30 s of queries hit the database together, during a deploy, possibly slowing it for the old pods still serving. Warm from a shared cache, limit the warm-up's concurrency, or roll out fewer pods at a time.
