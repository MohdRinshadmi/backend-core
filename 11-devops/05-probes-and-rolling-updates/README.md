# Topic 05 — Probes and Rolling Updates

> Kubernetes can only replace pods safely if they tell it the truth: "I am alive", "I can take work", "I am leaving".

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
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A shift change at a supermarket till.**

The new cashier first logs in and counts the cash drawer. Only then does the light above the till go on (**readiness**). The old cashier does not walk away while customers are still in the queue. They switch the light off, wait until the people already queuing are served, and then leave (**preStop** and **draining**).

The manager walks by every few minutes. If a cashier has fainted, somebody else takes over (**liveness**). But if the card terminal network is down, replacing the cashier does not help, and replacing all of them at once makes it worse.

A new cashier who needs half an hour of training should not be judged after five minutes (**startup probe**).

## Three probes

| Probe | Question | On failure |
|---|---|---|
| **readiness** | Can I take traffic now? | Removed from the Service's endpoints. Not restarted |
| **liveness** | Am I stuck beyond repair? | The container is **killed and restarted** |
| **startup** | Have I finished starting? | Liveness and readiness wait until it passes. Killed if it never does |

```yaml
containers:
  - name: api
    startupProbe:
      httpGet: { path: /health/live, port: 3000 }
      periodSeconds: 2
      failureThreshold: 30          # up to 60 s to start
    readinessProbe:
      httpGet: { path: /health/ready, port: 3000 }
      periodSeconds: 5
      failureThreshold: 2
    livenessProbe:
      httpGet: { path: /health/live, port: 3000 }
      periodSeconds: 10
      timeoutSeconds: 3             # the default is 1 s: one long GC pause fails it
      failureThreshold: 3
```

## What each probe should check

**Liveness: only the process itself.** "Is the event loop responding?" Never the database, Redis or another service.

From the script, ten pods and a database that is slow for 30 seconds:

| Liveness probe checks | Outage | Restarts |
|---|---|---|
| The database | **45 s** | 10 |
| Only the process | 30 s | 0 |

With the database in the liveness probe, every pod fails at the same moment, and all are restarted together. The database recovers after 30 s, but now no pod is up, and each needs 25 s for a cold start. A restart cannot fix a slow database. It only adds an outage of your own.

**Readiness: "can I serve requests right now?"**

- Startup work done: config loaded, caches warmed, connection pool open.
- Not shutting down.
- Dependencies only with care. If the shared database is down, all pods become unready together, and the Service has no endpoints at all. Users then get a generic 503 instead of your own error page or a cached answer. Check a dependency in readiness only if *this* pod can be broken while others are fine (for example, its own local cache).

**Startup: for slow starters.** From the script: an app needs 40 s to start, and liveness begins after 10 s with 3 × 10 s allowed. It is killed before it is up, again and again: `CrashLoopBackOff`. A startup probe with 30 × 2 s gives it 60 s, and liveness takes over afterwards.

```ts
let ready = false, shuttingDown = false;
app.get("/health/live", (_req, res) => res.sendStatus(200));            // reaching this handler is the proof
app.get("/health/ready", (_req, res) => res.sendStatus(ready && !shuttingDown ? 200 : 503));
await connectPool(); await warmCaches(); ready = true;
```

## Rolling updates

A Deployment replaces pods step by step:

```yaml
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1                  # at most 1 pod above 4 during the update
      maxUnavailable: 0            # never fewer than 4 ready pods
  minReadySeconds: 10              # ready for 10 s before it counts
  progressDeadlineSeconds: 300     # report failure if stuck for 5 minutes
```

The controller starts a new pod, **waits until it is ready**, then removes an old one, and repeats. Readiness is the brake. From the script, with a broken version 2:

| | Failed requests | Old pods left |
|---|---|---|
| Without a readiness probe | **98%** | 0: everything replaced by the broken version |
| With a readiness probe | 0% | 4: the rollout is stuck. An alert, not an outage |

Without a readiness probe, a pod counts as ready as soon as its container runs. The controller rolls the broken version everywhere in seconds.

```bash
kubectl rollout status deploy/api     # waits, and fails in CI if the deadline passes
kubectl rollout undo deploy/api       # back to the previous ReplicaSet
kubectl rollout history deploy/api
```

## Leaving without dropping requests

When a pod is deleted, two things start **at the same time**:

1. The kubelet runs the `preStop` hook, then sends SIGTERM to the container.
2. The endpoint controller removes the pod from the Service. Every node, kube-proxy and ingress must hear about it, which takes from milliseconds to a few seconds.

So the pod may receive SIGTERM while traffic is still being sent to it. From the script, real HTTP servers behind a proxy that learns of the removal after 300 ms:

| The pod, on SIGTERM | Requests sent | Failed |
|---|---|---|
| Exits at once | 110 | 9 |
| Closes its server at once (a "graceful" shutdown) | 112 | 9 |
| **preStop sleep, then drains** | 109 | **0** |

A graceful shutdown that stops accepting new connections at once is not enough. The pod must **keep accepting** until everybody has stopped sending:

```yaml
spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: api
      lifecycle:
        preStop:
          sleep: { seconds: 10 }     # Kubernetes 1.30+. Before that: exec ["sleep", "10"]
```

```ts
process.on("SIGTERM", () => {
  shuttingDown = true;                         // readiness now says 503
  server.close(() => process.exit(0));         // finish in-flight requests, accept nothing new
  server.closeIdleConnections();               // keep-alive connections would otherwise stay open
  setTimeout(() => process.exit(1), 25_000).unref();
});
```

The timings must fit: **preStop + drain < terminationGracePeriodSeconds**. Otherwise SIGKILL cuts the drain short. For workers, the same rules apply to jobs (Module 09, Topic 09).

## Other ways to lose pods

Node upgrades and the cluster autoscaler also remove pods. A **PodDisruptionBudget** limits how many may be removed at once by such voluntary actions:

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: api }
spec:
  minAvailable: 3
  selector: { matchLabels: { app: api } }
```

It does not protect against crashes or a node losing power. Only replicas on different nodes do.

## In production

- **Separate endpoints** for liveness and readiness, never one `/health` that checks everything.
- **No authentication and no heavy work** in probe handlers. They run every few seconds on every pod.
- **Watch the restart count.** `kubectl get pods` shows it. Restarts without a crash in the logs are usually a liveness probe that is too strict.
- **Let the pipeline wait** for `kubectl rollout status`, and roll back automatically when it fails (Topic 09).
- **Test the shutdown**: run a load test while deleting pods. Zero errors is the goal, and it is reachable.

## Common mistakes

- Liveness checks the database, which turns a slow database into a restart storm.
- No readiness probe, so broken versions roll out everywhere, and new pods get traffic before they can serve.
- The 1 s default timeout, which fails under load or during GC.
- Exiting at once on SIGTERM, or closing the server at once, while traffic is still routed to the pod.
- `initialDelaySeconds` on liveness instead of a startup probe for slow starters.
- A grace period shorter than preStop + drain.

## Advantages and disadvantages

**Advantages**

- Deploys at any time without errors, and a broken version stops itself.
- Stuck processes are replaced without a person.
- Slow starters and short dependency problems are handled cleanly.

**Disadvantages**

- Wrong probes cause outages of their own, at scale.
- Correct shutdown needs work in the application, not just YAML.
- Rollouts take longer with surge limits, minReadySeconds and preStop sleeps.

## When to use it, and when not

**Use it when**

- Readiness and a correct shutdown: every pod that receives traffic.
- Liveness: when the process can hang in a way it cannot recover from by itself (deadlocks, a stuck event loop).

**Avoid it when**

- Liveness probes "just because". A probe that can be wrong but rarely helps does more harm than none. Many teams run without liveness probes.

## Interview questions

**What is the difference between liveness and readiness?** Readiness decides whether a pod gets traffic: if it fails, the pod is removed from the Service but keeps running. Liveness decides whether the container is restarted. Liveness should check only the process, readiness whether the pod can serve right now.

**Why can requests fail when a pod is deleted, even with a graceful shutdown?** SIGTERM and the removal from endpoints happen in parallel, and the removal takes time to reach every proxy. If the pod stops accepting connections at once, requests still routed to it fail. A preStop sleep keeps it serving until the removal has propagated.

## Exercises

1. Your readiness probe checks Redis, and Redis restarts for 20 s. What do users see?
2. preStop sleeps 10 s, and draining takes up to 30 s. Which grace period do you set?

<details><summary>Answers</summary>

1. All pods become unready together. The Service has no endpoints, and users get 503 for 20 s, even for requests that do not need Redis.
2. More than 40 s, for example 45 s. The default of 30 s would kill the drain.
</details>

## Summary

Readiness decides whether a pod gets traffic, liveness whether it is restarted, and the startup probe protects slow starters. Liveness checks only the process, never shared dependencies, or a slow database becomes a restart storm. Readiness is the brake of a rolling update: without it, a broken version replaces everything. On deletion, SIGTERM and endpoint removal run in parallel, so keep serving during a preStop sleep, then drain, all within the grace period.

## Quiz

1. What happens to a pod whose readiness probe fails? And liveness?
2. Why should liveness not check the database?
3. What do `maxSurge: 1` and `maxUnavailable: 0` mean for 4 replicas?
4. Why is a graceful `server.close()` on SIGTERM not enough?
5. What does a PodDisruptionBudget protect against, and what not?

<details><summary>Quiz answers</summary>

1. Readiness: removed from endpoints, keeps running. Liveness: killed and restarted.
2. A database problem makes every pod fail at once. All restart together and cause an outage of their own, which a restart cannot fix.
3. At most 5 pods during the update, never fewer than 4 ready.
4. Traffic is still routed to the pod for a while after SIGTERM. Closing at once refuses those requests.
5. Voluntary disruptions like drains and autoscaler removals. Not crashes or lost nodes.

</details>

## Runnable code

- [code/rollout.ts](code/rollout.ts): Real HTTP pods removed during traffic in three ways, a rolling update of a broken version with and without readiness, a liveness probe that turns a slow database into a restart storm, and a slow starter saved by a startup probe

---

← [Kubernetes Basics](../04-kubernetes-basics/) · [Resources and Autoscaling](../06-resources-and-autoscaling/) →
