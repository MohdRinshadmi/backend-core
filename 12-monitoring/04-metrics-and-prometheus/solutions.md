# Metrics and Prometheus — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Buckets are cumulative: each counts observations at most its bound. Every observation is at most infinity, so `+Inf` counts all of them, which is the count.

**2.** The counter restarted at 0 at minute 6. The last value only counts the 4 minutes since then. Subtracting the first value ignores the 6 minutes before.

**3.** Each server's scrape resets the number, so each sees only what happened since the *other* server's last scrape. The counter is never reset by reading, so each server sees the true total at the moment of its scrape.

## B. Build

**4.** Add a gauge with the start time. When it changes between two scrapes, the process restarted, which is exactly where the counter dropped.

**5.** `increase` = the reset-aware sum of differences in the window. `irate` = the last difference divided by its time span. They differ most with spiky traffic: `irate` jumps with every sample, `increase`/`rate` smooth over the window.

**6.** `path.replace(/\/\d+/g, "/:id")` gives one route, so back to 20 series.

**7.** `new Counter({ name: "jobs_processed_total", labelNames: ["type"] })`, the same for `jobs_failed_total`, `new Histogram({ name: "job_duration_seconds", labelNames: ["type"], buckets: [0.1, 0.5, 1, 5, 15, 60, 300] })`, and a gauge `jobs_waiting` set from the queue in `collect()`.

## C. Reason

**8.** Find the metrics with the most series: `count by (__name__)`, or the TSDB status page in the UI. Usually one metric with a high-cardinality label from a recent deploy. Drop it with relabelling, fix the code, and add `sample_limit` per target.

**9.** Customer as a label is unbounded cardinality. Revenue per customer belongs to the database or a data warehouse. Prometheus can show total revenue and revenue per plan or region.

**10.** Push to a Pushgateway at the end of the job (with a job label, and delete the group when done), or send OTLP metrics to a collector. Record at least the last success time and duration, and alert if the last success is too old.
