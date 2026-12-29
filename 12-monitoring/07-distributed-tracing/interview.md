# Distributed Tracing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a trace, and what is a span?
2. Why is tracing useful in a microservice system?
3. What is the `traceparent` header?

## Intermediate

4. How is context propagated inside a Node process?
5. How do you trace through a message queue?
6. What can you learn from a waterfall?

## Advanced

7. Head-based or tail-based sampling?
8. Why do traces break, and how do you find where?
9. How do traces relate to logs and metrics?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A trace is all work for one request. A span is one timed operation in it, with a parent, attributes and status.

**2.** It shows the path and timing of a request across services, so you see where time is spent and where errors start.

**3.** The W3C standard header carrying version, trace ID, parent span ID and sampling flags between services.

**4.** Through AsyncLocalStorage (async context), which follows the request across awaits, so new spans find their parent.

**5.** Inject the context into message headers on publish, extract it on consume, and start the consumer span with it as parent or as a link.

**6.** Sequential calls that could run in parallel, network and queueing gaps, N+1 queries, retries, and which step is slowest.

**7.** Head is cheap but blind to the outcome. Tail keeps errors and slow traces but needs buffering. Often both: a head rate for volume, tail rules for the interesting ones.

**8.** A hop that does not propagate: an uninstrumented client, a proxy stripping headers, a queue, lost async context. Look at where traces start unexpectedly, at roots in services that should not be roots.

**9.** Trace IDs in logs link both ways, exemplars link metric spikes to traces, and span metrics derive RED metrics from traces.

</details>
