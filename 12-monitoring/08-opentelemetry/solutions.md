# OpenTelemetry — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The library calls the global API, which returns a no-op tracer until a provider is registered. Once the SDK's provider is set, the same API call returns a real tracer.

**2.** The simple processor exports each span on its own and keeps the failed ones, with no limit. The batch processor has a fixed queue of 2,048 and drops new spans when it is full and the backend is down.

**3.** The collector processes the spans once, then hands the same result to both exporters. That is fan-out: the apps sent each span only once.

## B. Build

**4.** At the root (no parent), draw a random number and store `sampled` in the context. Children read it from the parent context. Export only sampled spans. Every exported trace then has all its spans.

**5.** A step `spans.map((s) => ({ ...s, resource: { ...s.resource, "k8s.pod.name": podsByIp[s.resource["net.host.ip"]] } }))` before the batch step.

**6.** A counter with `add(n, attrs)` that sums per attribute set, and an export after every N calls (or on a timer) with the resource attached, like a periodic metric reader.

**7.** `new NodeSDK({ traceExporter: new OTLPTraceExporter(), metricReader: new PeriodicExportingMetricReader({ exporter: new OTLPMetricExporter() }), instrumentations: [getNodeAutoInstrumentations({ "@opentelemetry/instrumentation-fs": { enabled: false }, "@opentelemetry/instrumentation-dns": { enabled: false } })] }).start()`.

## C. Reason

**8.** Whether the simple processor is used, how many spans per request (noisy instrumentations like fs), large attributes (whole payloads), synchronous exporters, and sampling set to always-on. Profile the service (Topic 10).

**9.** Only the Collector's exporter configuration (and the vendor's dashboards and alerts). Application code, instrumentation and SDK configuration stay the same.

**10.** A `memory_limiter` as the first processor, bounded sending queues with retry, horizontal scaling behind a load balancer (by trace ID when tail sampling), resource limits, and alerts on the collector's own metrics for refused and dropped data.
