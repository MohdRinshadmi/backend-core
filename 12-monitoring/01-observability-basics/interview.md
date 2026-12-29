# Observability Basics — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are metrics, logs and traces?
2. What is the difference between monitoring and observability?
3. Which signal would you alert on, and why?

## Intermediate

4. Why do logs and traces cost more than metrics at scale?
5. What is a wide event?
6. How do you link logs, traces and metrics?

## Advanced

7. Walk through how you would investigate a sudden p99 increase.
8. What makes a system observable?
9. How would you control the cost of observability?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Metrics: aggregated numbers over time. Logs: records of single events. Traces: the path and timing of one request across services.

**2.** Monitoring watches known failure modes with predefined checks. Observability lets you investigate unknown ones by asking new questions of rich data.

**3.** Metrics: complete, cheap and fast to query. Ideally on symptoms users feel, like error rate and latency against an SLO.

**4.** Their volume grows with traffic, one record per event or span. Metrics cost a fixed amount per time series.

**5.** One structured record per unit of work, with many fields, that can later be filtered and grouped by any of them.

**6.** Trace and span IDs in every log line, exemplars on metrics pointing to traces, and shared attribute names across signals.

**7.** Scope it with metrics (which endpoint, since when, how much), look at traces of slow requests to find where, compare slow and normal requests to find what they share, check recent deploys, and confirm with profiles if it is code.

**8.** Rich, structured, high-cardinality context on every event, consistent naming, trace propagation, and tools that let you slice by any field.

**9.** Sample traces and logs (keep errors and slow ones), keep high-cardinality data out of metrics, set retention per signal, and drop noise at the source or in a pipeline.

</details>
