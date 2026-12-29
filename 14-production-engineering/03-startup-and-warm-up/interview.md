# Startup and Warm-up — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why is startup a production concern?
2. When should a service report ready?
3. What is a startup probe?

## Intermediate

4. How do you size database connection pools for a fleet?
5. How do you warm up a new instance?
6. Why should optional dependencies not block startup?

## Advanced

7. After a database outage, the service never recovers. Explain and fix.
8. Where should migrations run?
9. How do you make a slow-starting service autoscale well?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Deploys, autoscaling and recoveries start instances many times a day, often many at once, under load.

**2.** After configuration is valid, hard dependencies are connected, reference data is loaded and caches are warm.

**3.** A probe that runs until the first success and holds back liveness checks, so slow starters are not killed.

**4.** Sum over all clients of (maximum pods + surge) × pool size, below the database limit minus reserved connections. Otherwise use a pooler.

**5.** Preload hot data, run synthetic requests through hot paths, slow start in the load balancer, shared caches.

**6.** Startup order cannot be guaranteed, and an optional outage should degrade the service, not take it down.

**7.** All instances retry in lockstep and every wave overloads the recovering database. Exponential backoff with full jitter, not-ready while retrying, and a pooler.

**8.** Once, as a separate job before the rollout, with expand and contract so old and new code both work.

**9.** Shorten startup, scale earlier (lower target utilisation, predictive or scheduled scaling), keep headroom (Topic 05), use a startup probe.

</details>
