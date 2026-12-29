# Module 12 — Monitoring

How to know what your system is doing in production, and why: logs you can search, metrics you can graph and alert on, traces that follow one request through many services, and profiles that point at the line of code. In each step, the easy default misleads at scale: averages hide the slow tail, labels explode the bill, sampling breaks traces, and alerts page all night for nothing.

**Before you start:** Module 07, Topics 01 and 02 (measuring performance, the event loop), Module 06, Topic 04 (service communication), Module 09, Topic 09 (operating workers), and Module 11, Topics 04 to 06 (Kubernetes basics, probes, resources). They are assumed here.

**By the end you can:** explain what metrics, logs and traces are each good for, write structured logs that carry a request ID and never leak secrets, keep log storage cheap, instrument a service with Prometheus metrics and correct labels, compute percentiles that are not lies, build dashboards that answer "what is broken" in seconds, trace a request across services and sample it well, set up OpenTelemetry with a Collector, define SLOs with burn-rate alerts that page only when it matters, and find bugs, slow functions, a blocked event loop and memory leaks from production data.

Topic 01 is the overview. Topics 02 and 03 are about logs, 04 to 06 about metrics, 07 and 08 about traces, and 09 and 10 about acting on all of it. Do Topic 01 first. Topic 05 builds on 04, and 08 builds on 07.

The scripts need neither Prometheus nor Grafana nor a tracing backend. They rebuild the essential rules in small: counters and `rate()`, histogram buckets, log rotation, trace context propagation, a span pipeline, error budgets. Real HTTP servers, real V8 CPU and heap profiles, and Node's own event loop monitor are used where it matters.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Observability Basics](01-observability-basics/) | yes |
| 02 | [Structured Logging](02-structured-logging/) | yes |
| 03 | [Log Aggregation](03-log-aggregation/) | yes |
| 04 | [Metrics and Prometheus](04-metrics-and-prometheus/) | yes |
| 05 | [Histograms and Percentiles](05-histograms-and-percentiles/) | yes |
| 06 | [Dashboards](06-dashboards/) | yes |
| 07 | [Distributed Tracing](07-distributed-tracing/) | yes |
| 08 | [OpenTelemetry](08-opentelemetry/) | yes |
| 09 | [SLOs and Alerting](09-slos-and-alerting/) | yes |
| 10 | [Error Tracking and Profiling](10-error-tracking-and-profiling/) | yes |

← [Course index](../README.md)
