# SLOs and Alerting — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. SLOs for a real service
For a service you know, write two SLIs (availability and latency), SLO targets, the PromQL queries, the burn-rate alerts and a budget policy. Defend each number.

**Hint:** start from what users notice: a failed checkout, a slow search.

## 2. Measure alert quality
Replay a month of real or generated traffic with incidents labeled. For each alert rule, compute precision (pages that were real), recall (incidents that paged) and detection time.

## 3. Dependencies
Your API depends on a database (99.95%), a payment provider (99.9%) and a cache (99.9%, with a fallback). What SLO can you offer? How do retries, fallbacks and timeouts change it?

**Hint:** without handling, availabilities multiply. A fallback removes a dependency from the product.

## 4. An SLO tool
Write a small generator that reads a YAML SLO definition (service, SLI queries, target, window) and outputs Prometheus recording and alerting rules for all three burn-rate tiers.
