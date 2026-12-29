# OpenTelemetry — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is OpenTelemetry?
2. What is OTLP?
3. What are semantic conventions?

## Intermediate

4. What is the difference between the API and the SDK?
5. How do you set up OpenTelemetry in a Node service?
6. Why use the batch span processor?

## Advanced

7. What does the Collector do, and how would you deploy it?
8. How do you link logs, metrics and traces with OpenTelemetry?
9. How do you keep OpenTelemetry from hurting the application?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A vendor-neutral standard and toolkit for traces, metrics and logs: API, SDK, conventions, protocol and Collector.

**2.** The OpenTelemetry Protocol for sending telemetry over gRPC or HTTP.

**3.** Standard attribute and metric names, such as `http.route` or `service.name`, so data is comparable across services and tools.

**4.** The API defines how to create telemetry and is a no-op alone. The SDK implements recording, sampling and export, and is installed by the app.

**5.** Install the SDK and auto-instrumentations, start them with `--import` before the app, configure name, resource, sampler and endpoint with environment variables, and export OTLP to a collector.

**6.** It exports in batches with a bounded queue: few network calls, bounded memory, and drops instead of blocking when the backend is down.

**7.** It receives, processes (filter, redact, sample, enrich, batch) and exports telemetry to one or more backends. Usually an agent per node and a gateway pool for tail sampling and export.

**8.** Trace and span IDs in log records, exemplars on metrics, shared resource attributes, and span metrics derived from traces.

**9.** Batch processing with bounded queues, sensible sampling, disabling noisy instrumentations, small attributes, and a local collector with a memory limiter.

</details>
