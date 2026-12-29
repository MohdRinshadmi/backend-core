# Topic 06 — Resources and Autoscaling

> Requests are what you reserve, limits are where you are stopped. Get them wrong, and your pods are slow at 60% CPU or killed without a word.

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

**A shared office with a meeting room booking system.**

When you book the room for four people, the system makes sure four chairs are free for you (**request**). Nobody else can book them. If you bring a fifth person and a chair is free, fine (**burstable**).

The water supply is metered per team: 100 litres per hour (**CPU limit**). Use it all in the first 15 minutes, and the tap is closed for the other 45, even if you only needed a glass (**throttling**).

The room has a fire limit of six people. The seventh is not asked to wait. They are thrown out (**memory limit**, **OOMKilled**).

And the facility manager watches how crowded the floor is, and opens or closes rooms (**autoscaler**). If they react to every coffee break, the doors never stop moving (**flapping**).

## Requests and limits

```yaml
resources:
  requests: { cpu: 500m, memory: 512Mi }   # reserved: used by the scheduler
  limits:   { memory: 512Mi }              # the ceiling: enforced by the kernel
```

| | Request | Limit |
|---|---|---|
| Used by | The scheduler: the pod only goes where this much is unreserved (Topic 04) | The kernel, through cgroups (Topic 01) |
| **CPU** | A guaranteed share under contention | Throttled: the pod must wait |
| **Memory** | Reserved on the node | **Killed** (OOMKilled, exit 137) |

`1` CPU is one core, `500m` is half. `Mi` is mebibytes.

CPU is compressible: too little makes you slow. Memory is not: too little kills you.

## CPU limits throttle in bursts

A CPU limit is a **quota per 100 ms period**, shared by **all threads** of the container. With `limit: 1`, the container may use 100 ms of CPU time in each 100 ms. Four busy threads use it up in 25 ms and then all wait 75 ms.

Node runs your code on one thread, but the garbage collector and libuv use more. From the script, requests of 10 ms every 25 ms, and every 500 ms three helper threads busy for 40 ms:

| CPU limit | Average use | p50 | p99 | Periods throttled |
|---|---|---|---|---|
| none | 0.64 CPU | 10 ms | 10 ms | 0% |
| 2 CPU | 0.64 CPU | 10 ms | 10 ms | 0% |
| 1 CPU | 0.65 CPU | 10 ms | **82 ms** | 40% |

On average, the pod uses 65% of its limit, and the dashboard looks relaxed. But in bursts it hits the quota, and the p99 is eight times higher. Averages over a minute cannot show 100 ms periods.

What to do:

- Watch `container_cpu_cfs_throttled_periods_total` (Module 12, Topic 04), not only CPU use.
- Many teams set **CPU requests but no CPU limits** for latency-sensitive services. The request still guarantees the share. Spare CPU on the node is used instead of wasted.
- If you must limit (shared clusters, cost control), leave generous headroom above the request.

## Memory: the heap does not know the container

Memory limits kill. The kernel does not ask V8 to collect garbage first. From the script, a 512 MiB container, and about 80 MiB outside the heap (code, buffers, native memory):

| Node flag | Live data | Result |
|---|---|---|
| `--max-old-space-size=1024` | 300 MiB | **OOMKilled (exit 137)**, no stack trace |
| `--max-old-space-size=384` | 300 MiB | fine |
| `--max-old-space-size=384` | 420 MiB | crash: "JavaScript heap out of memory" |

V8 collects harder only as the heap nears **its own** limit. If that limit is above the container's, garbage piles up until the kernel kills the process. With the heap limit at about 75% of the container's, V8 does the work, and a real leak ends in a clear error message with a heap that can be inspected.

```yaml
env:
  - name: NODE_OPTIONS
    value: "--max-old-space-size=384"      # ~75% of a 512Mi limit
```

`process.constrainedMemory()` shows the limit the process sees. Set memory **request = limit**: a pod that relies on memory nobody reserved for it is killed when the node fills up.

## Quality of service and eviction

From requests and limits, each pod gets a class:

| Class | When | Evicted under node memory pressure |
|---|---|---|
| **Guaranteed** | requests = limits for CPU and memory, in every container | Last |
| **Burstable** | Some requests set, not equal to limits | In the middle, the most above their request first |
| **BestEffort** | Nothing set | **First** |

From the script: `debug-shell` (BestEffort) → `api` (Burstable, 444 MiB above its request) → `reports` (Burstable) → `payments` (Guaranteed).

A `LimitRange` gives defaults to pods that set nothing, and a `ResourceQuota` caps a namespace's total.

## The Horizontal Pod Autoscaler

The HPA changes the number of replicas:

```
desired = ceil(current replicas × current metric / target)
```

With 4 pods at 90% CPU and a target of 60%: ceil(4 × 90 / 60) = 6.

**CPU utilization is relative to the request.** A pod that requests 250m and uses 500m is at 200%. Wrong requests give a wrong autoscaler.

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 30
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300      # the default: scale down to the highest wish of the last 5 min
```

From the script, two hours, a spike from 400 to 1,500 requests per second, and ±25% noise:

| Scale-down window | Changes in 2 h | Overloaded | Pods on average |
|---|---|---|---|
| None | **278** | 3.75 min | 12.8 |
| 5 minutes | 12 | 1.5 min | 13.8 |

Without a window, the HPA follows every bump. Each scale-down is a shutdown (Topic 05), each scale-up a cold start, and after scaling down too eagerly, the next bump finds too few pods. The window costs one pod on average and saves the rest.

## Scaling takes time

From a traffic spike to a new pod taking traffic:

1. Metrics are collected and averaged: 15 to 60 s.
2. The HPA acts on its next check: up to 15 s.
3. The pod is scheduled. If no node has room, the cluster autoscaler or Karpenter adds one: **1 to 3 minutes**.
4. The image is pulled and the app starts: seconds to a minute (Topic 02).
5. Readiness passes.

That is why the target is 60% and not 95%: the headroom carries the load while new pods come. For spikes you can predict (a newsletter, a sale), scale up beforehand.

## Choosing the signal

| Workload | Scale on |
|---|---|
| CPU-bound API | CPU utilization |
| API that mostly waits on I/O | Requests per second or in-flight requests per pod |
| Queue workers | Queue length or age of the oldest job (KEDA, Module 09, Topic 09) |

Set `maxReplicas` from what your **database** can take. Twice the pods with ten connections each can bring it down (Module 04, Topic 08).

## In production

- **Requests from measurement**: about the p90 to p95 of real use over a week. The Vertical Pod Autoscaler in recommendation mode, or Goldilocks, suggests numbers.
- **Memory request = limit.** CPU request set, CPU limit generous or absent.
- **`NODE_OPTIONS=--max-old-space-size`** at about 75% of the memory limit.
- **Alert on OOMKills and throttling**, not only on usage.
- **Do not run HPA on CPU and VPA on the same pods.** They fight.

## Common mistakes

- No requests: the scheduler overfills nodes, and pods are evicted under pressure.
- CPU limit equal to the request on a latency-sensitive Node service.
- A memory limit without a matching heap limit.
- Requests copied from another service, so autoscaling percentages mean nothing.
- An HPA with `minReplicas: 1`: no redundancy, and a cold start for the first spike.
- Scaling on CPU for workers that wait on HTTP calls.

## Advantages and disadvantages

**Advantages**

- Requests make scheduling predictable and protect neighbours from each other.
- Autoscaling follows real load, and saves money at night.
- QoS classes keep the important pods alive under pressure.

**Disadvantages**

- Limits cause throttling and kills that are hard to see from averages.
- Autoscaling reacts with delay, so headroom is still needed.
- Requests must be maintained as the code changes.

## When to use it, and when not

**Use it when**

- Requests: always. Memory limits: always. HPA: when load varies over the day.

**Avoid it when**

- CPU limits on latency-sensitive services in a cluster you control.
- Autoscaling a service whose load is flat, or whose bottleneck is a database that cannot scale with it.

## Interview questions

**Why can a pod be slow at 60% average CPU?** A CPU limit is a quota per 100 ms period, shared by all threads. Bursts from the GC or parallel work use up the quota early in a period, and the whole container waits for the rest of it. Averages hide this. Look at throttling metrics, and consider removing CPU limits.

**Why was my Node pod OOMKilled without a "heap out of memory" error?** The V8 heap limit was above the container's memory limit, so V8 did not collect hard enough and the kernel killed the process at the cgroup limit. Set `--max-old-space-size` to about 75% of the limit.

## Exercises

1. 6 pods at 30% CPU, target 60%. What does the HPA want?
2. A pod requests 200m CPU and uses 300m. What utilization does the HPA see?

<details><summary>Answers</summary>

1. ceil(6 × 30 / 60) = 3, subject to `minReplicas` and the scale-down window.
2. 150%.
</details>

## Summary

Requests reserve capacity and guide the scheduler. Limits cap usage: CPU limits throttle per 100 ms period across all threads, and memory limits kill. A Node pod can be throttled at 65% average CPU, and OOMKilled if its heap limit is above the container's. Set memory request = limit, a heap of about 75% of it, and CPU requests with generous or no limits. The HPA scales by `current × metric / target`, relative to requests, needs a scale-down window against flapping, and needs headroom because new pods take minutes.

## Quiz

1. What happens when a container exceeds its CPU limit? Its memory limit?
2. Why can bursts cause throttling at low average CPU?
3. What does `--max-old-space-size` have to do with OOMKills?
4. What is the HPA formula?
5. Which pods are evicted first under memory pressure?

<details><summary>Quiz answers</summary>

1. CPU: throttled until the next period. Memory: killed with exit 137.
2. The quota is per 100 ms period and shared by all threads. Parallel bursts use it up early, and all threads wait.
3. If the heap limit is above the container limit, garbage piles up and the kernel kills the process before V8 collects harder.
4. desired = ceil(current replicas × current metric / target).
5. BestEffort pods, then Burstable pods furthest above their requests.

</details>

## Runnable code

- [code/resources.ts](code/resources.ts): CPU throttling at 65% average use, simulated per millisecond, a heap limit above the container's limit, an HPA with and without a scale-down window, and the eviction order of QoS classes

---

← [Probes and Rolling Updates](../05-probes-and-rolling-updates/) · [Kubernetes Networking](../07-kubernetes-networking/) →
