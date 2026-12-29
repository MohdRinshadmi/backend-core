# Structured Logging — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is structured logging?
2. What are log levels for?
3. Where should a containerized app write its logs?

## Intermediate

4. How do you correlate all log lines of one request?
5. How do you keep secrets out of logs?
6. What belongs in the message, and what in fields?

## Advanced

7. How do you control the cost of logging at high traffic?
8. How do you get detailed logs for failures without logging everything?
9. How do logs relate to metrics and traces?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Writing logs as machine-readable records with named fields, usually one JSON object per line.

**2.** To separate what needs attention from details, and to switch detail on or off without code changes.

**3.** To stdout and stderr. The platform collects and ships them.

**4.** A request ID (and trace ID) on every line, carried with AsyncLocalStorage or child loggers, and passed to downstream services.

**5.** Redaction by key in the logger, never logging whole objects or headers, keeping values out of messages, and scanning in the pipeline as a safety net.

**6.** The message is a short, stable event name. All values go into fields with stable names and types.

**7.** One wide event per request, sampling successful requests while keeping errors and slow ones, debug off, short retention, and dropping noise in the pipeline.

**8.** Buffer debug lines per request in memory and write them only if the request fails or is slow.

**9.** Metrics give cheap aggregates for alerting, traces show timing across services, logs give detail. The trace ID links logs and traces, and metrics can be derived from structured logs.

</details>
