# Resources and Autoscaling — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** During a burst, four threads run at once: 4 ms of CPU per millisecond. A 100 ms quota lasts 25 ms, and the main thread then waits. With 2 CPU, the quota of 200 ms is enough for the 120 ms burst plus requests.

**2.** In the first case, the heap may grow to 1,024 MiB, so V8 does not collect hard and the kernel kills at 512 MiB. In the third, the live data does not fit in V8's own limit, so V8 itself gives up with a clear message.

**3.** It scales down after every dip, which saves pods on average. But the next bump finds too few, and new pods need a minute before they are ready.

## B. Build

**4.** Six threads × 40 ms = 240 ms of CPU, more than the 200 ms quota of a period. 2 CPU now throttles too, and the p99 rises.

**5.** Up to about 430 MiB (512 − 80 outside the heap). Leave room for spikes outside the heap: 384 is a safe choice.

**6.** At 90%, normal noise reaches 100% often. Fewer pods on average, many more overloaded minutes. The headroom of 60% is what absorbs spikes during the minute that new pods need.

**7.** With KEDA, a `ScaledObject` with a trigger for the queue (Redis list length, RabbitMQ, SQS) and `minReplicaCount: 1`, `maxReplicaCount: 20`. With a plain HPA: `type: External`, metric `queue_length`, `target: { type: AverageValue, averageValue: 100 }`.

## C. Reason

**8.** CPU throttling (`cfs_throttled_periods`), GC pauses and event loop delay (Module 12, Topic 10). A CPU limit close to the request is the usual cause.

**9.** Requests far above real use (compare requests with p95 use per workload), idle environments at night, `minReplicas` set too high, nodes poorly packed, and missing spot or ARM instances.

**10.** `maxReplicas` was not set from the database's capacity: 40 pods × pool size exceeded its connection limit. Cap replicas, use a connection pooler (PgBouncer), reduce pool size per pod, and scale on a metric that includes the database's health.
