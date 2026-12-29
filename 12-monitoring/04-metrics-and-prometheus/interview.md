# Metrics and Prometheus — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are the metric types in Prometheus?
2. How does Prometheus collect metrics?
3. What does `rate()` do?

## Intermediate

4. Why should you `rate()` before `sum()`?
5. What is cardinality, and how do you control it?
6. Why prefer histograms over summaries?

## Advanced

7. Why is a gauge that resets on read a bad idea?
8. How would you make Prometheus highly available and keep data for a year?
9. What would you put into the metrics of a new service from day one?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Counter, gauge, histogram and summary.

**2.** It pulls the `/metrics` endpoint of every discovered target on a fixed interval and stores the samples as time series.

**3.** It computes the per-second increase of a counter over a window, treating drops as resets.

**4.** Each series' resets must be handled on its own. Summing raw counters hides a reset in the total, which `rate()` then misreads.

**5.** The number of distinct label combinations. Keep label values to small fixed sets, use route templates, never IDs, set limits per scrape, and watch the largest metrics.

**6.** Histograms can be aggregated across instances by adding buckets, and quantiles chosen at query time. Summary quantiles are fixed and cannot be combined.

**7.** Every reader resets it for the others, so two scrapers each see part of the data, and missed scrapes lose data. Counters are correct for any number of readers.

**8.** Two identical Prometheus servers per cluster, with Thanos, Mimir or a hosted backend for deduplication, global queries and long-term storage in object storage.

**9.** A request histogram per route and status (rate, errors, duration), default process metrics, metrics for pools and queues, and a few business counters.

</details>
