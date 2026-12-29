# Histograms and Percentiles — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a percentile?
2. Why is average latency misleading?
3. What does a histogram metric store?

## Intermediate

4. How do you compute a p99 across many pods in Prometheus?
5. Why can percentiles not be averaged?
6. How do you choose histogram buckets?

## Advanced

7. Why do high percentiles matter more in systems with fan-out?
8. What is coordinated omission, and how do you avoid it?
9. Histograms or summaries?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The value below which that share of observations falls. p99 = 99% were at most this.

**2.** A few slow requests pull it up, many fast ones pull it down. It describes neither typical nor bad experiences.

**3.** Cumulative counts of observations at most each boundary, plus the sum and the count.

**4.** `histogram_quantile(0.99, sum by (le) (rate(x_bucket[5m])))`: add bucket rates across pods, then estimate.

**5.** A percentile keeps one point of each distribution. The combined distribution needs the full counts.

**6.** Dense where most requests are, a boundary at the SLO threshold, and some for the tail above the worst normal latency.

**7.** A request that waits for many calls is as slow as the slowest, so the backends' p99 becomes the user's typical experience.

**8.** A load tester that waits for responses sends nothing during stalls and records too few slow requests. Use open-model tools with a fixed arrival rate, measuring from the planned send time.

**9.** Histograms: they can be merged across instances and time, and quantiles are chosen at query time. Summaries cannot be merged.

</details>
