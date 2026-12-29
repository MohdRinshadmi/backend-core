# Probes and Rolling Updates — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Both stop accepting new connections at once. The proxy keeps sending requests to the pod for 300 ms, and those connections are refused. In-flight requests are short, so letting them finish makes no visible difference.

**2.** Without a readiness probe, a pod is ready as soon as its container runs. The controller never waits, and the broken pods count as healthy.

**3.** All pods are restarted together after 30 s of failures, and each needs 25 s to start. The database is fine again at 90 s, but no pod is ready until about 105 s.

## B. Build

**4.** Requests fail again: the pod closes at 600 ms, but the proxy sends until 1,000 ms. The preStop sleep must be longer than the slowest propagation.

**5.** Still 0% fail, but only 3 old pods serve during the stuck rollout: capacity drops by a quarter. `maxUnavailable` trades capacity for speed.

**6.** No. Each pod still fails three checks in a row during the 30 s and is restarted. Staggering only spreads the restarts over a few seconds. The fix is to leave the database out of liveness.

**7.** `live` always returns 200 when the handler runs. `ready` returns 200 only if `warmed && !shuttingDown`. On SIGTERM, set `shuttingDown`, then `server.close()` and `closeIdleConnections()`, with a forced exit before the grace period.

## C. Reason

**8.** `kubectl describe pod` → Last State: `OOMKilled` (Topic 06) or "Liveness probe failed". A liveness timeout of 1 s under load or GC pauses is a common cause.

**9.** A partner API problem would then restart every pod (liveness) and remove all from traffic (readiness). Liveness: process only. Readiness: this pod's own state. Dependencies belong on dashboards and alerts.

**10.** Higher `maxSurge` (more nodes needed), `maxUnavailable` above 0 (less capacity), shorter `minReadySeconds` (less time to notice a bad pod), faster startup (smaller image, less warm-up). The preStop sleep is per pod and runs in parallel, so it does not add up.
