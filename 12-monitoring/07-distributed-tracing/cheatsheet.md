# Distributed Tracing — Cheat Sheet

```
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
tracestate:  vendor1=opaque,vendor2=xyz
baggage:     tenant=acme,plan=pro
```

```ts
// Manual spans with OpenTelemetry (after the SDK is set up, Topic 08)
import { trace, SpanStatusCode } from "@opentelemetry/api";
const tracer = trace.getTracer("shop-orders");

await tracer.startActiveSpan("reserve stock", async (span) => {
  span.setAttributes({ "order.items": items.length, "customer.tier": tier });
  try { await reserve(items); }
  catch (err) { span.recordException(err as Error); span.setStatus({ code: SpanStatusCode.ERROR }); throw err; }
  finally { span.end(); }
});
```

```ts
// Context through a queue: inject on publish, extract on consume
import { context, propagation } from "@opentelemetry/api";
const headers: Record<string, string> = {};
propagation.inject(context.active(), headers);          // producer: add to message headers
const parent = propagation.extract(context.active(), message.headers);   // consumer
context.with(parent, () => handle(message));
```

| Pattern in the waterfall | Means |
|---|---|
| stairs of independent calls | could run in parallel |
| client ≫ server | network, pool, queue |
| many tiny DB spans | N+1 |
| repeated client spans | retries |
