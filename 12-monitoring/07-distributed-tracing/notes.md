# Distributed Tracing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
trace = tree of spans for one request · span = timed step with parent · context = trace ID + current span ID

## Propagation
in-process: AsyncLocalStorage · between services: `traceparent: 00-<trace>-<parent>-<flags>` · queues: message headers

## Waterfall
sequential independent calls · client vs server gap (network, pools) · uncovered time · N+1 · retries

## Sampling
head: cheap, blind to outcome · tail: keeps errors and slow, needs a buffering collector · one decision per trace

## What trips people up
- One uninstrumented client or proxy splits the trace.
- Independent sampling per service = no complete traces.
- IDs in span names break grouping.
- Baggage travels everywhere, including third parties.
- Untraced services hide exactly the problem.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
