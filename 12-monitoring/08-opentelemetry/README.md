# Topic 08 — OpenTelemetry

> Instrument your code once, in a standard way, and send the data anywhere. OpenTelemetry is the common language that lets your app, your libraries and every monitoring vendor understand each other.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**Electrical sockets and plugs.**

Before standards, every appliance came with its own wiring, and moving house meant rewiring. Now the appliance has a standard plug (**the API**), the house has standard sockets and wiring (**the SDK**), and the power can come from any supplier (**exporters, vendors**).

A lamp with a plug works even in a house without power: it just does nothing (**the API without an SDK is a no-op**). And a fuse box between the street and the house protects the house when the supply misbehaves, and lets you change supplier without touching a single appliance (**the Collector**).

## The problem

Five years ago, every monitoring vendor had its own agent and its own library. Switching vendors meant re-instrumenting every service. Libraries could not ship instrumentation, because they did not know which vendor you used. Traces from a service using vendor A and one using vendor B did not join.

OpenTelemetry (OTel), a CNCF project, standardizes all of it:

| Part | What it is |
|---|---|
| **API** | Interfaces to create spans, metrics and logs. What libraries and your code call |
| **SDK** | The implementation: sampling, processing, exporting. Installed once, by the application |
| **Semantic conventions** | Standard names: `http.route`, `http.response.status_code`, `db.system`, `service.name` |
| **OTLP** | The wire protocol for sending telemetry (gRPC or HTTP) |
| **Collector** | A separate process that receives, processes and forwards telemetry |
| **Instrumentation libraries** | Ready-made instrumentation for HTTP, Express, pg, Redis, Kafka, and hundreds more |

Traces, metrics and logs are covered, and profiles are being added.

## API and SDK

Libraries depend only on the small API package. The application decides whether and how to record, by installing the SDK.

From the script, a library instrumented only against the API:

| | Result |
|---|---|
| No SDK registered | 1,000,000 instrumented requests in 49 ms, **0 spans** |
| SDK registered | 2,000 spans from 1,000 requests, the library's span a child of the request's span |

Without an SDK, the API is a no-op that costs almost nothing. That is why library authors can instrument freely. The same library code produces real, linked spans once the app turns on the SDK.

## Setting it up in Node

Instrumentation patches modules like `http`, `express` and `pg` when they are loaded. So the SDK must start **before anything else**:

```ts
// instrumentation.ts
import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";

new NodeSDK({
  traceExporter: new OTLPTraceExporter(),                 // to OTEL_EXPORTER_OTLP_ENDPOINT
  instrumentations: [getNodeAutoInstrumentations({ "@opentelemetry/instrumentation-fs": { enabled: false } })],
}).start();
```

```bash
node --import ./dist/instrumentation.js dist/server.js
```

Most settings come from standard environment variables, the same in every language:

```bash
OTEL_SERVICE_NAME=shop-api
OTEL_RESOURCE_ATTRIBUTES=service.version=2.4.1,deployment.environment=production
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

The **resource** describes who produces the data: service name, version, environment, pod, region. It is attached to every span, metric and log.

## Processors: batch, and never hurt the app

Finished spans go to a span processor, which hands them to an exporter. From the script, 100,000 spans, and the backend is down for 60,000 of them:

| Processor | Export calls | In memory during the outage |
|---|---|---|
| Simple: one export per span | 100,000 | **60,000 spans piling up** |
| Batch: bounded queue, batches of 512 | 83 | At most 2,048. **57,984 dropped and counted** |

The batch processor makes few network calls, and when the backend is down it **drops** instead of growing without limit. Losing some telemetry is acceptable. An app that runs out of memory because its monitoring backend is down is not. Use the simple processor only in tests.

## The Collector

Apps send OTLP to a nearby **Collector**, which forwards to one or more backends. It is a pipeline of receivers, processors and exporters:

```yaml
receivers:
  otlp: { protocols: { grpc: {}, http: {} } }
processors:
  memory_limiter: { check_interval: 1s, limit_percentage: 80 }
  filter/health:
    traces: { span: ['attributes["http.route"] == "/health"'] }
  attributes/scrub:
    actions:
      - { key: http.request.header.authorization, action: delete }
      - { key: user.email, action: hash }
  batch: {}
exporters:
  otlp/tempo:  { endpoint: tempo:4317 }
  otlphttp/vendor: { endpoint: https://otlp.vendor.example }
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, filter/health, attributes/scrub, batch]
      exporters: [otlp/tempo, otlphttp/vendor]
```

From the script: 300 request spans in, 200 out to **each of two backends**, health checks dropped, authorization headers deleted, emails hashed.

What the Collector gives you:

- **Change backends without touching apps.** Moving from one vendor to another is a config change.
- **One place for policy**: redaction, filtering, sampling (tail sampling lives here, Topic 07), enrichment with Kubernetes metadata (`k8sattributes`).
- **Protection**: apps hand off quickly to a local collector, which buffers and retries.

Typical deployment: an **agent** collector on every node (DaemonSet), and a central **gateway** pool for tail sampling and export.

## Semantic conventions

Standard names make data from every service and library comparable:

| Attribute | Example |
|---|---|
| `service.name`, `service.version` | `shop-api`, `2.4.1` |
| `http.request.method`, `http.route`, `http.response.status_code` | `GET`, `/orders/:id`, `200` |
| `db.system`, `db.query.text` | `postgresql`, `SELECT …` |
| `server.address`, `server.port` | `payments.internal`, `443` |
| `messaging.system`, `messaging.destination.name` | `kafka`, `orders` |

Dashboards, alerts and vendor features work across services only if everyone uses the same names. Add your own attributes with a company prefix (`shop.cart.size`).

## Linking the signals

From the script: every log line carries the active trace ID, and each histogram bucket keeps an **exemplar**, one recent trace ID with its value. The 2.5 s bucket's exemplar leads to the slow trace, whose log says "slow payment provider".

- **Logs**: OTel instrumentation for pino and winston adds `trace_id` and `span_id` to each line (Topic 02).
- **Exemplars**: a spike on a latency graph links to a real slow trace (Topic 05).
- **Span metrics**: the Collector can compute RED metrics from spans, so dashboards and traces agree (Topic 06).

## In production

- **Start the SDK first** (`--import`), or nothing gets instrumented.
- **Set the resource** on every service: name, version, environment.
- **Batch processor, bounded queues, a memory limiter** in the collector. Telemetry must never take the app down.
- **Sampling is parent-based**, decided once at the root, with tail sampling in the collector for errors and slow traces.
- **Turn off noisy instrumentation** (fs, dns) that floods traces with tiny spans.
- **Watch the pipeline**: the SDK and the Collector report dropped spans and export failures as metrics.

## Common mistakes

- Initializing the SDK after `express` or `pg` were already imported.
- The simple span processor in production.
- Sending directly from every app to a vendor, with keys in every service and no way to redact or switch centrally.
- Custom names for things that have semantic conventions.
- Every span exported, no sampling, and a bill that grows with traffic.
- No `service.name`, so everything shows up as `unknown_service:node`.

## Advantages and disadvantages

**Advantages**

- One instrumentation, any backend: no vendor lock-in.
- Libraries ship their own instrumentation through the API.
- Traces, metrics and logs share context and names.

**Disadvantages**

- Many packages and moving parts. The JavaScript SDK changes often.
- Auto-instrumentation adds some overhead and can produce too much data.
- The Collector is one more system to operate.

## When to use it, and when not

**Use it when**

- Any new instrumentation today. It is the industry standard, supported by every major vendor and open-source backend.

**Avoid it when**

- You only need a few Prometheus metrics in a small service: prom-client is simpler. Even then, OTel metrics can export in Prometheus format if you grow.

## Interview questions

**What is the difference between the OpenTelemetry API and the SDK?** The API defines how to create telemetry and does nothing on its own. Libraries depend on it. The SDK implements it: sampling, processing, exporting. Only the application installs and configures the SDK, so libraries can be instrumented without forcing a vendor or cost on anyone.

**Why use a Collector instead of exporting directly to a vendor?** It decouples apps from backends: switch or add backends by config, redact and filter centrally, do tail sampling, add Kubernetes metadata, and buffer and retry close to the app, without changing any service.

## Exercises

1. Your traces show `unknown_service:node`. What is missing?
2. Why must the SDK be started with `--import` before the app's code?

<details><summary>Answers</summary>

1. `service.name` in the resource, for example through `OTEL_SERVICE_NAME`.
2. Instrumentation works by patching modules when they are loaded. Modules imported before the SDK started are not patched, so their calls produce no spans.
</details>

## Summary

OpenTelemetry is the vendor-neutral standard for telemetry: an API that libraries call, an SDK that the app installs, semantic conventions for names, OTLP for transport, and a Collector for processing. The API without an SDK is a cheap no-op. Start the SDK before anything else, and set the resource. Use the batch processor, which sends few requests and drops instead of growing when the backend is down. Route through a Collector to filter, redact, sample and fan out, so backends can change without touching apps. Link logs and metrics to traces through trace IDs and exemplars.

## Quiz

1. Which OTel package should a library depend on?
2. What does the resource describe?
3. What does the batch processor do when its queue is full?
4. Name three things a Collector can do between app and backend.
5. What is an exemplar?

<details><summary>Quiz answers</summary>

1. The API only.
2. The entity producing the telemetry: service name, version, environment, host or pod.
3. It drops new spans and counts them, instead of blocking the app or growing memory.
4. Filter, redact or hash attributes, tail-sample, add Kubernetes metadata, batch, retry, fan out to several backends.
5. A sample stored with a metric bucket, carrying a trace ID, so a metric links to a concrete trace.

</details>

## Runnable code

- [code/otel.ts](code/otel.ts): An API that is a no-op until an SDK is registered, simple and batch processors during a backend outage, a collector pipeline that filters, redacts and fans out to two backends, and logs and an exemplar that lead to a slow trace

---

← [Distributed Tracing](../07-distributed-tracing/) · [SLOs and Alerting](../09-slos-and-alerting/) →
