# OpenTelemetry — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
API (libraries) + SDK (the app) + semantic conventions + OTLP + Collector. Instrument once, export anywhere.

## Node
SDK first: `node --import ./instrumentation.js` · auto-instrumentations · env: OTEL_SERVICE_NAME, OTEL_RESOURCE_ATTRIBUTES, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_TRACES_SAMPLER

## Processing
batch processor: few calls, bounded queue, drops when full · simple only in tests · parent-based sampling

## Collector
receivers → processors (memory_limiter, filter, attributes, k8sattributes, tail_sampling, batch) → exporters · agent per node + gateway

## What trips people up
- SDK started after the modules it should patch.
- `unknown_service:node`: no service name.
- Direct export to vendors from every app.
- Noisy instrumentations (fs, dns) flood traces.
- Custom names where conventions exist.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
