# Topic 03 — Startup and Warm-up

> A service is most fragile in its first minute: pools are opening, caches are empty, and every other instance may be starting at the same moment. Startup is a production event, and deploys make it happen many times a day.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A restaurant opening for the evening.**

The doors do not open while the ovens are still cold and the fridges empty. The kitchen preheats, preps the popular dishes, and only then lets guests in. And if every restaurant on the street opens at the same minute, they do not all call the same supplier at once: the supplier would be swamped and deliver to nobody.

## Why startup matters

Module 11, Topic 05 covers the probes and how a pod leaves without dropping requests. This topic is about the other end: how a process **arrives**. It matters because:

- Every deploy restarts every instance. Ten deploys a day means ten fleet-wide startups.
- Autoscaling adds instances at the worst moment: under load.
- After an outage, everything restarts at once and hits dependencies that are just recovering.

## Connection pools add up

Each instance opens a database connection pool. The database has a fixed limit (`max_connections` in PostgreSQL; each connection costs a process and memory). From the script, 20 pods and a limit of 200:

| Situation | Pods × pool | Connections | Refused |
|---|---|---|---|
| Steady state, pool 10 | 20 × 10 | 200 | 0 |
| Rolling update, `maxSurge: 25%` | 25 × 10 | 250 | **50** |
| Autoscaler at its maximum of 40 pods | 40 × 10 | 400 | **200** |
| Pool sized for the maximum: 200 / (40 + 25%) | 50 × 4 | 200 | 0 |

Everything worked until the first deploy or the first traffic peak. The rule:

**(max pods + surge) × pool size ≤ database connections − reserved**

Count every client: API pods, workers (Module 09), cron jobs, migrations, admin tools. When the numbers do not fit, put a pooler in front of the database (PgBouncer, RDS Proxy) so thousands of client connections share a few hundred server connections (Module 04, Topic 08). Topic 01 shows how to check pool × instances in the configuration itself.

## Do not take traffic before you are ready

Startup work: read and validate configuration (Topic 01), connect to the database, load reference data, compile templates, warm caches. A process that listens before all of that is done, and says it is ready, receives traffic it cannot serve.

From the script, real HTTP servers: initialisation takes 400 ms, and a load balancer polls readiness every 100 ms:

| Readiness | Requests failed in the first 900 ms |
|---|---|
| 200 as soon as the server listens | about **11 of 40** |
| 503 until initialisation has finished | **0** of about 27 |

```ts
let ready = false;
const server = http.createServer(app);
server.listen(port);                          // listen early: liveness and readiness must answer
await connectDatabase();                      // retry with backoff inside, see below
await loadReferenceData();
await warmCaches();
ready = true;                                 // only now does /ready return 200

app.get("/ready", (req, res) => res.status(ready && !shuttingDown ? 200 : 503).end());
```

If startup is slow (large caches, JIT-heavy code, big models), use a Kubernetes **startup probe** so the liveness probe does not kill the pod before it has finished starting (Module 11, Topic 05).

## Cold caches

A new instance has empty in-process caches. Its first requests miss, hit the database, and are slow. From the script, the first 200 requests after start, 500 products with a power-law popularity, a miss costs a 20 ms query:

| Start | Misses | p50 | p99 |
|---|---|---|---|
| Cold cache | **83** | about 24 ms | about 86 ms |
| Top 100 preloaded before ready | **25** | about 15 ms | about 50 ms |

With many instances starting together (a deploy), all their misses arrive at the database at the same time. That is a stampede (Module 05, Topic 05) caused by the deploy itself.

Ways to warm up:

- **Preload** the hot set (top products, configuration, permissions) before reporting ready.
- **Ramp traffic** to new instances gradually: slow start in load balancers (Envoy `slow_start_config`, NGINX Plus `slow_start`, AWS ALB slow start mode).
- **Warm the runtime**: send synthetic requests through the main code paths before ready. V8 compiles hot functions after they have run; the first calls are interpreted and slower.
- Prefer a **shared cache** (Redis) for data that is expensive to rebuild, so a new instance is not cold for long.

## Restarts that stampede

When a dependency fails, clients fail too, and often all of them restart or reconnect **together**. When the dependency comes back, they all hit it in the same second, and it falls over again.

From the script: the database comes back, but connection setup (TLS, authentication, a backend process) is expensive, and it can handle 15 new connections per second. 50 pods reconnect:

| Retry strategy | Result |
|---|---|
| Every 1 s, all together | **Still down after 120 s**: every second 50 attempts overload it |
| Exponential backoff with full jitter | **All connected after 18 s** |

```ts
async function connectWithBackoff(connect: () => Promise<void>, maxDelay = 30_000) {
  for (let attempt = 0; ; attempt++) {
    try { return await connect(); }
    catch (err) {
      const delay = Math.random() * Math.min(maxDelay, 1000 * 2 ** attempt);   // full jitter
      log.warn({ err, attempt, delay }, "database not reachable, retrying");
      await sleep(delay);
    }
  }
}
```

Kubernetes `CrashLoopBackOff` adds backoff to restarts, but its delays are the same for every pod, so pods that crashed together restart together. Retrying inside the process with jitter, while reporting not ready, is better than crashing. Module 07, Topic 09 explains jitter in general.

## Startup order and dependencies

- A service should **start even when an optional dependency is down** (the recommendation service, the email provider) and degrade. Only hard dependencies (its own database) block readiness.
- Do not encode a startup order between services ("A must start before B"). In a distributed system, everything restarts in any order. Every service retries its dependencies.
- Run **migrations as a separate step** before the rollout, not in every pod's startup (Module 04, Topic 09). Twenty pods racing to migrate is a classic startup outage.
- Keep startup **fast**. Every second of startup slows every rollout, every autoscale and every recovery.

## In production

- Pool sizes are computed from the maximum instance count plus surge, and checked against the database limit. A pooler is used when they do not fit.
- Readiness turns green only after initialisation and warm-up. Slow starters have a startup probe.
- New instances get traffic gradually (slow start), with the hot set preloaded.
- Reconnects use exponential backoff with full jitter, inside the process.
- Migrations run once, before the rollout.
- Startup time is measured and has a budget (for example, ready within 20 s).

## Common mistakes

- Pool size chosen for steady state and forgotten during deploys and autoscaling.
- `/ready` that returns 200 from the first moment.
- Liveness probe that kills slow starters.
- Every pod running migrations on startup.
- Fixed-interval reconnect loops.
- Crashing on a missing optional dependency.
- Cold caches on every instance at once after each deploy.

## Advantages and disadvantages

**Advantages**

- Deploys and scale-ups become invisible to users.
- Recoveries after outages finish instead of looping.

**Disadvantages**

- Warm-up makes startup slower, which slows rollouts and autoscaling.
- Preloading needs to know what is hot, and keeps memory busy.

## When to use it, and when not

**Use it when**

- Always size pools and add backoff with jitter.
- Warm-up when cold starts show up in the latency graphs after deploys.

**Avoid it when**

- Heavy warm-up for services with little traffic: a few slow requests may be cheaper than a slower rollout.

## Interview questions

**Your deploy fails with "too many connections" although the service runs fine. Why?** During a rolling update old and new pods run at the same time (surge), so the total number of pool connections is higher than at steady state. Size the pool for maximum pods plus surge, reduce pool sizes, or put a pooler such as PgBouncer in front of the database.

**Why use jitter when reconnecting?** Instances that failed together retry together. Without jitter, every retry wave arrives in the same instant and overloads the recovering dependency again. Random delays spread the attempts so the dependency can accept them.

## Exercises

1. 30 API pods with pool 10, 10 worker pods with pool 5, maximum surge 25%, database limit 400. Does it fit?
2. Why should migrations not run in each pod's startup?

<details><summary>Answers</summary>

1. API: 38 × 10 = 380 (30 + 25% rounded up). Workers: 13 × 5 = 65. Total 445 > 400: no. Reduce the pools or add a pooler.
2. Many pods race to apply the same migration, may lock tables while serving traffic, and a failed migration crash-loops every pod. Run it once, as a separate step before the rollout.
</details>

## Summary

Startup happens on every deploy, scale-up and recovery. Pools add up: a fleet at exactly the database limit refused 50 connections during a rolling update and 200 at the autoscaler's maximum. Size pools for maximum pods plus surge, or use a pooler. Say ready only after initialisation: an early 200 failed about a quarter of the first requests, a gated readiness none. Preloading the hot set cut misses in the first 200 requests from 83 to 25. Reconnect with exponential backoff and full jitter: fixed 1 s retries kept a recovering database down for over two minutes, jittered retries got 50 pods connected in 18 s.

## Quiz

1. What is the formula for safe pool sizes?
2. When should `/ready` return 200?
3. What does a startup probe protect against?
4. Name three ways to warm up a new instance.
5. Why is a fixed retry interval dangerous after an outage?

<details><summary>Quiz answers</summary>

1. (maximum pods + surge) × pool size ≤ database connections − reserved, summed over every client.
2. After configuration, connections, reference data and warm-up are done, and while not shutting down.
3. A liveness probe killing a pod that is still starting.
4. Preload the hot set, slow-start traffic in the load balancer, send synthetic requests through hot paths, use a shared cache.
5. Clients that failed together retry together, and every wave overloads the recovering dependency.

</details>

## Runnable code

- [code/startup.ts](code/startup.ts): Connection pools during steady state, rollouts and autoscaling, real HTTP servers taking traffic before and after initialisation, a cold and a warmed cache, and 50 pods reconnecting with and without jitter

---

← [Feature Flags](../02-feature-flags/) · [Blast Radius](../04-blast-radius/) →
