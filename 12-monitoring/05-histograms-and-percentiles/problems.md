# Histograms and Percentiles — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Measure coordinated omission
Load a local server that pauses for 1 s every 10 s, with autocannon (closed loop) and k6 with `constant-arrival-rate`. Compare their p99 and explain the difference.

## 2. Bucket design
Take a week of real latencies from a service (from logs). Design buckets that keep the p95 and p99 estimates within 10% of the truth with at most 12 buckets.

**Hint:** compute the exact quantiles first, then place boundaries around them.

## 3. Native histograms
Enable native histograms in Prometheus and prom-client (or OpenTelemetry exponential histograms). Compare accuracy and series count with classic buckets.

## 4. Tail at scale
Simulate a service tree: a page fans out to 10 services, each fans out to 5 more. How does the leaf p99 translate into the page's p50 and p99? What do hedged requests at each level do?
