# Metrics and Prometheus — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/prometheus.ts`. Why is the bucket `le="+Inf"` always equal to `_count`?
2. Why does `(last − first) / time` give 20 per second instead of 50?
3. Why do the two servers see 6,400 and 5,600 with the reset-on-read gauge, but the full count with the counter?

## B. Build

4. Add a `/metrics` field for `process_start_time_seconds` and use it to explain a reset in part 2.
5. Implement `increase(samples, window)` and `irate` (using only the last two samples). When do they differ most?
6. In part 4, replace the raw path with a normalized route by replacing numbers with `:id`. Count the series.
7. Write prom-client code for a queue worker: jobs processed and failed (counters, label `type`), job duration (histogram), jobs waiting (gauge).

## C. Reason

8. Your Prometheus uses 40 GB of memory and keeps getting OOMKilled. How do you find the cause?
9. A product manager wants a dashboard of revenue per customer from Prometheus. What do you say?
10. A batch job runs for 20 seconds every hour. How do you get metrics from it?
