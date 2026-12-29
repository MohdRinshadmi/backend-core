# Capacity Planning — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Each request needs 2 ms of the single event loop. Once the loop is always busy, more concurrent requests only wait longer in line.

**2.** Latency is proportional to 1 / (1 − u): 1/0.1 = 10 against 1/0.05 = 20 doubles it, while 1/0.5 = 2 against 1/0.45 ≈ 2.2 barely moves.

**3.** If one zone had more, losing that zone would remove more than a third of the capacity.

## B. Build

**4.** Throughput grows almost linearly with concurrency (about 50 per second per concurrent request), because waiting on a timer does not use the event loop. The limit becomes memory, sockets or the downstream service, not CPU.

**5.** 6,000 / 100 = 60, × 4/3 = 80 instances, 20 per zone.

**6.** The 9,000 limit is reached when 2 × forecast(m) > 9,000, around month 23 itself. Start the upgrade by month 20, or plan a temporary measure (read replicas, caching, a feature flag to shed load) for the peak.

**7.** `-Math.log(0.01) * mean`: 92 ms at 50%, 460 ms at 90%, 920 ms at 95%. The simulation matches.

## C. Reason

**8.** Yes: for the autoscaler's maximum, for the database and other stateful parts, for quotas, and because new instances take minutes to arrive.

**9.** The connection pool, the database, a downstream API, locks, the event loop blocked by one slow function, memory and garbage collection, network bandwidth.

**10.** Measured capacity per instance, current peak utilisation, headroom needed for losing a zone, latency at the proposed utilisation (from the queue model or a load test), growth forecast, and the cost of an outage.
