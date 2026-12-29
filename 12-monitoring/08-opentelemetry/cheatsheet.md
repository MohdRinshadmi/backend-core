# OpenTelemetry — Cheat Sheet

```bash
npm i @opentelemetry/api @opentelemetry/sdk-node @opentelemetry/auto-instrumentations-node \
      @opentelemetry/exporter-trace-otlp-http @opentelemetry/exporter-metrics-otlp-http
node --import ./dist/instrumentation.js dist/server.js
```

```bash
OTEL_SERVICE_NAME=shop-api
OTEL_RESOURCE_ATTRIBUTES=service.version=2.4.1,deployment.environment=production
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
OTEL_NODE_DISABLED_INSTRUMENTATIONS=fs,dns
OTEL_BSP_MAX_QUEUE_SIZE=2048           # batch span processor
OTEL_LOG_LEVEL=info                     # SDK diagnostics
```

```ts
import { trace, metrics, context } from "@opentelemetry/api";
const tracer = trace.getTracer("shop");
const meter = metrics.getMeter("shop");
const orders = meter.createCounter("shop.orders.placed", { unit: "{order}" });
const latency = meter.createHistogram("shop.checkout.duration", { unit: "s" });

orders.add(1, { "payment.method": "card" });
trace.getActiveSpan()?.setAttribute("shop.cart.size", 12);
```

```yaml
# collector: traces pipeline
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, filter/health, attributes/scrub, tail_sampling, batch]
      exporters: [otlp/tempo]
```

| Ports | |
|---|---|
| 4317 | OTLP gRPC |
| 4318 | OTLP HTTP |
