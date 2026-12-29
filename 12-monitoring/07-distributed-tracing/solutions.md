# Distributed Tracing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Four server spans (one per service), three client spans (gateway → orders, orders → inventory, orders → payments), and four spans of work (check token, SELECT stock, charge card, INSERT order).

**2.** The client span includes everything outside inventory's handler: opening a connection, sending the request, and receiving the response. The first call to a service has no reused connection yet.

**3.** A trace is complete only if all four kept their spans: 0.05⁴ = 0.000625%, about 0.06 of 10,000 traces.

## B. Build

**4.** Set `status: "error"` in `span` when `fn` throws. In the backend, the trace counts as failed if any span has an error. The client span in orders gets the error too, if it sees a 5xx.

**5.** Two client spans `GET /charge` under the same orders span, one failed and one successful, with the gap of the backoff between them.

**6.** Yes, if the consumer extracts the context from the message headers and starts its span with it as parent (or as a link). The span starts later than the request ended, which the waterfall shows as a long gap.

**7.** Keep a `Map<traceId, Span[]>`. When a span without parent ends, decide, then flush or drop the whole list. Add a timeout for traces whose root never ends.

## C. Reason

**8.** Whether the gateway forwards `traceparent` (some strip unknown headers or start their own trace), whether the backends extract it (instrumentation installed and loaded first), and whether they use the W3C format rather than an older one like B3.

**9.** Span count per trace and per service: a new loop that creates a span per item, a chatty library newly auto-instrumented, a changed sampling rate, or large attributes such as whole payloads.

**10.** No. Baggage travels to every downstream service, including third parties, and is logged and stored in many places. Pass a user ID if needed, and look up personal data where it is allowed.
