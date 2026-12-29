# Capacity Planning — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is capacity planning?
2. How do you find out what one server can handle?
3. Why is 100% utilisation bad?

## Intermediate

4. How much headroom do you keep, and for what?
5. How do you forecast growth?
6. What is lead time, and why does it matter?

## Advanced

7. Plan capacity for a product launch expected to bring 5× traffic.
8. Your database will run out in four months and the migration takes six. What do you do?
9. How do capacity planning and autoscaling fit together?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Making sure there is enough of every resource for expected demand plus failures, in time, at reasonable cost.

**2.** Load test one instance with realistic traffic, raise concurrency, and take the highest throughput where latency still meets the target.

**3.** Queueing: latency grows as 1 / (1 − u), so near full every spike becomes timeouts.

**4.** For a zone failure (N/(N−1) × peak), deploy surges, spikes and growth until the next review.

**5.** Fit historical peaks on a log scale, add known events and seasonality, review against reality.

**6.** The time to get more capacity. You must act one lead time before you run out.

**7.** Load test at 5× in a production-like environment, find each limit in the chain, raise quotas early, pre-scale, add feature flags to switch off expensive features, plan a war room.

**8.** Buy time: caching, read replicas, query optimisation, archiving old data, a bigger instance as a stopgap, shedding non-critical load. And start the migration now.

**9.** Autoscaling handles minute-to-minute changes within limits; planning sets those limits, covers stateful parts and lead times, and keeps headroom for failures.

</details>
