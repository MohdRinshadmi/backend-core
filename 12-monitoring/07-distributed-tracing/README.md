# Topic 07 — Distributed Tracing

> A request crosses five services, two queues and a database. A trace is its travel diary: every stop, how long it took, and which stop was the problem.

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

**A parcel with a tracking number.**

The parcel gets a number when it is posted (**trace ID**). Every depot scans it on arrival and departure, and writes down where it came from (**span**, **parent**). Afterwards, the whole journey can be shown on one timeline: two hours in Leipzig, then eleven hours waiting in Kassel (**waterfall**).

The number must be on the label at every hand-over. If one courier repacks the parcel into a new box without the label, the journey breaks into two unrelated parcels (**broken propagation**).

And the post does not keep the full history of every parcel for ever. A careful post office keeps every parcel that was lost or late, and a few normal ones for comparison (**tail sampling**).

## The problem

Checkout takes 310 ms. The gateway's metrics show 310 ms, the orders service's metrics show 280 ms, inventory shows 60 ms, payments 120 ms. Where do the rest go? Who waits for whom? Logs of five services, each with its own clock and its own request ID, do not join up.

A trace records the whole request as one tree of timed steps, across every service.

## Trace, span, context

| Term | Meaning |
|---|---|
| **Trace** | All work for one request, identified by a 16-byte **trace ID** |
| **Span** | One timed step: an incoming request, an outgoing call, a query. It has a span ID, a **parent** span ID, a name, start, end, status and attributes |
| **Context** | The trace ID and current span ID, carried along so that new spans know their parent |

Span kinds tell the role: `server` (handling an incoming request), `client` (making a call), `internal`, `producer` and `consumer` (queues).

## Passing the context

Inside a process, the context follows the async flow, in Node through **AsyncLocalStorage** (Topic 02). Across processes, it travels in a header. The W3C standard is `traceparent`:

```
traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             │  │                                │                └ flags: 01 = sampled
             │  │                                └ the caller's span ID (the parent)
             │  └ trace ID
             └ version
```

Every outgoing call adds it, and every incoming request reads it. `tracestate` carries vendor data, and `baggage` carries your own key-values (like a tenant ID) to every service downstream. Be careful with baggage: it travels to every service, including third parties.

For queues, the context goes into the message's headers or attributes. The consumer's span links back to the producer's.

In practice, OpenTelemetry's auto-instrumentation does all this for HTTP, gRPC, databases and queues (Topic 08). The script builds it by hand so you can see the mechanism.

## Reading a waterfall

From the script, four real HTTP services, with inventory and payments called one after the other:

```
gateway: GET /checkout                   310 ms  ███████████████████████████████████████
  gateway: check token                    12 ms  ██
  gateway: GET /orders                   296 ms    █████████████████████████████████████
    orders: GET /orders                  281 ms     ███████████████████████████████████
      orders: GET /stock                 116 ms     ██████████████
        inventory: GET /stock             59 ms      ███████
          inventory: SELECT stock         59 ms      ███████
      orders: GET /charge                137 ms                    █████████████████
        payments: GET /charge            120 ms                     ███████████████
          payments: charge card          120 ms                     ███████████████
      orders: INSERT order                27 ms                                     ███
```

What to look for:

- **Sequential calls that do not depend on each other.** Stock and charge run one after the other. In parallel, the script's request takes **183 ms instead of 310 ms**. (Whether you may charge before checking stock is a business question. The trace makes it visible.)
- **The gap between client and server span.** `orders: GET /stock` takes 116 ms, but inventory only worked 59 ms. The rest is network, connection setup, TLS, or queueing before the handler. Here, the first call opens a new connection.
- **Time not covered by children**: the parent's own work, or something not instrumented.
- **Many small identical spans**: an N+1 query pattern (Module 04, Topic 08).
- **Retries**, visible as repeated client spans.

## Broken traces

From the script, the orders service calls payments with an HTTP client that does not add the header:

```
2 traces for one request. Roots: payments: GET /charge | gateway: GET /checkout
```

Payments starts a new trace, and the link is gone. Common causes: an uninstrumented HTTP client, a message queue without header propagation, a proxy or API gateway that strips unknown headers, a thread or callback that loses the async context. Check new integrations by looking at a real trace end to end.

## Sampling

Tracing every request at high traffic is expensive (Topic 01). So traces are sampled. From the script, 10,000 traces, 115 of them with errors:

| Strategy | Traces kept | Errors kept |
|---|---|---|
| **Head sampling** 5%: decided when the request starts | 498 | 3 |
| **Tail sampling**: all errors, all slow, 5% of the rest, decided when the trace is complete | 796 | **115** |

Head sampling is simple and cheap, but decides before anyone knows how the request ends. It throws away almost all the traces you will want. Tail sampling keeps the interesting ones, but must hold every span until the trace is complete, usually in an OpenTelemetry Collector. All spans of a trace must reach the same collector instance (a load-balancing exporter routes by trace ID).

Whatever the strategy, the decision must be made **once per trace** and followed by every service (the `sampled` flag, and "parent-based" samplers). From the script: if each of 4 services samples 5% on its own, **0 of 10,000** traces are complete.

## Traces and the other signals

- Put the **trace ID in every log line**. From a trace, jump to its logs, and back (Topic 02).
- **Exemplars**: a latency histogram can store a trace ID with a sample bucket, so a spike on a graph links to an example trace (Topic 08).
- **Span metrics**: request rate, errors and duration can be computed from spans in the collector, so traces and RED dashboards agree.

## In production

- **Instrument with OpenTelemetry**, auto-instrumentation first, then manual spans for important business steps (Topic 08).
- **Name spans by operation, not by value**: `GET /orders/:id`, not `GET /orders/91`. The same rule as metric labels.
- **Add attributes that help find patterns**: customer tier, cart size, feature flags, retry count. High cardinality is fine on spans.
- **Tail-sample errors and slow requests**, keep a baseline of normal ones, and set retention for days, not months.
- **Look at traces of normal requests** regularly. Waste like sequential calls and N+1 queries is visible without any incident.

## Common mistakes

- Head sampling at 1% and then "we never have a trace of the failing requests".
- Each service sampling independently, so traces are always incomplete.
- Proxies, queues or clients that drop `traceparent`.
- Span names with IDs, which break grouping in the tracing backend.
- Secrets or personal data in span attributes and baggage.
- Tracing only some services, so the gaps are exactly where the problem is.

## Advantages and disadvantages

**Advantages**

- Shows where time goes and where errors start, across every service.
- Reveals waste like sequential calls, N+1 queries and retries.
- Links metrics and logs to concrete requests.

**Disadvantages**

- Every service and every hop must propagate context, or traces break.
- Volume and cost grow with traffic and depth, so sampling is needed.
- Tail sampling needs extra infrastructure.

## When to use it, and when not

**Use it when**

- More than one service is involved in a request, or a request touches queues, databases and external APIs.

**Avoid it when**

- A single small service with one database: logs with timing and a few metrics usually suffice. Tracing becomes valuable as soon as a second service appears.

## Interview questions

**How does a trace connect spans across services?** Each outgoing call carries the trace ID and the current span ID in the `traceparent` header. The receiving service reads it, and its server span uses the caller's span as parent. Inside a process, the context follows the async flow, in Node through AsyncLocalStorage.

**Head or tail sampling?** Head sampling decides at the start: cheap and simple, but it drops most error traces. Tail sampling decides when the trace is complete, so it can keep all errors and slow requests, but it needs a collector that buffers whole traces.

## Exercises

1. A client span lasts 300 ms, and the matching server span 40 ms. Where can the other 260 ms be?
2. Why must all services follow the root's sampling decision?

<details><summary>Answers</summary>

1. Network latency, DNS, connection and TLS setup, waiting for a free connection in a pool, queueing in a proxy or before the handler, or the response being slow to transfer.
2. Otherwise each service keeps a different random subset of spans, and almost no trace is complete.
</details>

## Summary

A trace is the tree of timed spans for one request across services, joined by a trace ID and parent span IDs. The context follows the async flow inside a process and travels in the W3C `traceparent` header between processes, including through queues. Waterfalls reveal sequential calls, network gaps, N+1 queries and retries. One client that drops the header breaks the trace. Sample once per trace, and prefer tail sampling to keep errors and slow requests. Link traces with logs and metrics through trace IDs and exemplars.

## Quiz

1. What are the four parts of a `traceparent` header?
2. What is the difference between a client and a server span?
3. What does a big gap between a client span and its server span suggest?
4. Why does head sampling lose error traces?
5. What does tail sampling need that head sampling does not?

<details><summary>Quiz answers</summary>

1. Version, trace ID, parent span ID, flags.
2. A client span measures an outgoing call from the caller's side. A server span measures handling the request on the callee's side.
3. Time outside the handler: network, connection setup, pools or queues before the request is handled.
4. It decides at the start, before it is known that the request will fail, and keeps only a small random share.
5. Buffering all spans of a trace until it is complete, in one place, before deciding.

</details>

## Runnable code

- [code/tracing.ts](code/tracing.ts): Four real HTTP services that propagate `traceparent`, a waterfall of 11 spans, the same request with parallel calls, a trace broken by a missing header, and head against tail sampling

---

← [Dashboards](../06-dashboards/) · [OpenTelemetry](../08-opentelemetry/) →
