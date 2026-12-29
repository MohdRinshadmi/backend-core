# OpenTelemetry — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Full stack, open source
With Docker Compose, run a Node API instrumented with OTel, a Collector, Tempo for traces, Prometheus for metrics, Loki for logs and Grafana. Jump from a metric spike to an exemplar trace to its logs.

## 2. Measure the overhead
Load a service at a fixed rate with no instrumentation, with auto-instrumentation at 100% sampling, and at 10% sampling. Compare p50, p99 and CPU.

**Hint:** use a constant-arrival-rate load test (Topic 05).

## 3. Instrument a library
Write a small library (for example a cache client) that uses only `@opentelemetry/api` to create spans and metrics. Show that it costs nothing without an SDK and works with one.

## 4. Redaction policy
Write Collector processors that remove every attribute matching a list of sensitive keys, hash user identifiers, and drop spans of health checks. Test them with telemetry that contains planted secrets.
