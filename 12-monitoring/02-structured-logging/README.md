# Topic 02 — Structured Logging

> A log line is written once and read by a machine thousands of times. Write it for the machine: fields, not sentences.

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

**A ship's logbook versus a diary.**

A diary says: "Rough day. The wind picked up in the afternoon and we turned north a bit." Lovely to read, impossible to compare across a hundred ships.

A logbook has columns: time, position, heading, speed, wind force. Each entry is short and in the same format. A hundred logbooks can be put side by side, sorted by wind force, and searched for every ship that turned north in force 7 (**structured fields**).

Every entry carries the voyage number, so you can follow one voyage across pages written by different officers on different watches (**request ID**, **context**).

And nobody writes the safe's combination into the logbook, however useful it might be later (**redaction**).

## The problem

From the script, the question is "failed payments over 100 EUR, by customer". The logs say:

```
INFO Payment failed for customer 42: amount 120.50 EUR (card declined)
INFO Payment failed for customer 7: amount 80.00 EUR (insufficient funds)
INFO payment_failed customer=42 amount=310.00EUR reason=card_declined         ← after a refactor
WARN Payment for customer 99 failed - 150.00 EUR                               ← another developer
```

A regex written for the first format finds customer **42 once**. The right answer is 42 twice and 99. Free text breaks the moment somebody rephrases a message, and nobody notices that the dashboard built on the regex is now wrong.

## JSON lines

Write one JSON object per line, with fields:

```json
{"ts":"2026-12-22T14:05:01.204Z","level":"error","msg":"payment failed","customer":42,"amount":120.5,"currency":"EUR","reason":"card_declined","requestId":"req-2","trace_id":"4bf92f…"}
```

Now `msg = "payment failed" AND amount > 100` is a query, not a guess, and it finds `[42, 42, 99]`. The message is a stable, short event name. The details live in fields with stable names and types.

Use a logging library that does this fast: **pino** is the usual choice in Node. Never `console.log` with string concatenation in a server.

```ts
import pino from "pino";
const log = pino({ level: process.env.LOG_LEVEL ?? "info", redact: ["req.headers.authorization", "*.password"] });
log.error({ customer: 42, amount: 120.5, reason: "card_declined" }, "payment failed");
```

## Context on every line

A server handles many requests at once, and their lines interleave. From the script, three concurrent requests:

```
order of requestIds: req-1 req-2 req-3 req-2 req-1 req-3 req-2 req-3 req-1
```

Without a request ID, "payment failed" could belong to any of them. With one, filtering `requestId = req-2` gives the whole story: `loading cart → charging card → payment failed`.

Passing a logger through every function is tedious. **AsyncLocalStorage** carries the context through every `await` automatically:

```ts
import { AsyncLocalStorage } from "node:async_hooks";
const context = new AsyncLocalStorage<{ requestId: string; userId?: number }>();

app.use((req, _res, next) => context.run({ requestId: req.get("x-request-id") ?? crypto.randomUUID() }, next));

const log = (level: string, msg: string, fields = {}) =>
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...context.getStore(), ...fields }));
```

pino's child loggers (`log.child({ requestId })`) do the same when you pass them along. With OpenTelemetry, the trace ID is added automatically, which links every log line to its trace (Topic 08).

## Levels

| Level | Use for | In production |
|---|---|---|
| `error` | Something failed and needs attention: a request failed, a job gave up | On |
| `warn` | Something unexpected, handled: a retry, a fallback | On |
| `info` | Business events: one per request, an order placed, a job done | On |
| `debug` | Details for developers | Off, or buffered (see below) |

Make the level configurable at runtime, by environment variable or an admin endpoint, so you can turn on debug for one service during an incident without a deploy.

An `error` should mean "someone may need to act". If expected failures like a wrong password are logged as errors, real errors drown.

## Never log secrets

The most common way secrets leak is not hackers. It is a log line. From the script, logging a whole request object "for debugging":

| | Secrets in the log |
|---|---|
| Without redaction | **5 of 5**: password, bearer token, cookie, card number, CVV |
| With redaction by key name | 0 |

Logs are copied to many systems, kept for months, and read by many people. A password in a log is a password in all of them.

- **Redact by key** in the logger: `password`, `token`, `authorization`, `cookie`, `card_number`, `cvv`, `secret`, `api_key`.
- **Do not log whole objects** (`req`, `user`, `error.config` from HTTP clients, which contains headers). Pick the fields you need.
- **Personal data** (email, name, IP address) is also regulated. Log IDs instead, or hash, and keep retention short.
- Redaction by key cannot see secrets inside strings: `"login failed for token abc123"`. Keep values out of messages.

## Volume and cost

From the script, 2,000 requests per second, 300 bytes per line, $0.50 per GB ingested:

| | Per day | Ingest cost |
|---|---|---|
| Debug everywhere (13 lines per request) | 674 GB | $337 |
| One info line per request | 52 GB | $26 |

Storage, indexing and retention come on top. Ways to keep detail without the bill:

- **One wide event per request** instead of a dozen small lines (Topic 01).
- **Sampling**: keep every error and slow request, and a small share of the rest.
- **Buffer debug lines per request**, and write them only if the request fails. From the script: 1,000 requests with 1% failures write **1,120 lines instead of 13,000**, and every failure still comes with its 12 debug lines.

## Write to stdout

In containers, write logs to **stdout** and let the platform collect them (Topic 03). Do not manage log files, rotation or shipping inside the app. One process, one stream.

Logging must not block the event loop. pino writes asynchronously and can move formatting to a worker thread (`pino.transport`). Pretty-printing is for development only.

## In production

- **A standard set of fields** in every service: `ts`, `level`, `msg`, `service`, `version`, `env`, `requestId`, `trace_id`.
- **One info event per request** with route, status, duration and the business IDs.
- **Log errors with their stack**, as a field (`err.stack`), not as many lines.
- **Review log statements in code review**, like any other output: is it useful, is it safe, is it affordable?
- **Alert on metrics, not on log lines** where possible (Topic 09). Counting log lines is fragile.

## Common mistakes

- String messages with values inside, instead of fields.
- Logging whole request, user or error objects, with headers and passwords.
- `error` level for expected events.
- Debug logging left on in production, and a bill to match.
- Log lines without a request or trace ID.
- `console.log` in hot paths, formatting large objects synchronously.

## Advantages and disadvantages

**Advantages**

- Logs can be queried, grouped and turned into metrics reliably.
- Every line of a request can be found, across services.
- Message changes do not break dashboards.

**Disadvantages**

- Harder to read raw in a terminal (use `pino-pretty` locally).
- Field names must be agreed on across services.
- Rich fields make it easy to log too much, including personal data.

## When to use it, and when not

**Use it when**

- Every server process. There is no good reason for free-text logs in a service.

**Avoid it when**

- Command-line tools for humans, where plain text is the interface. Even there, a `--json` option helps automation.

## Interview questions

**Why structured logs instead of text?** Fields with stable names can be queried and grouped reliably, while regexes over prose break whenever a message changes. Structured logs also carry context like request and trace IDs, and can be turned into metrics.

**How do you get a request ID into every log line without passing it everywhere?** Store it in AsyncLocalStorage at the start of the request. The logger reads the store, which follows the request across every await. Or use child loggers, or OpenTelemetry, which adds trace IDs automatically.

## Exercises

1. Why is `msg: "User 42 logged in from 10.0.0.1"` a bad log message?
2. Which fields would you redact by default?

<details><summary>Answers</summary>

1. The values are inside the text, so they cannot be filtered or grouped, and the IP address is personal data. Better: `msg: "login"`, `userId: 42`, and the IP only if needed, perhaps truncated.
2. password, secret, token, authorization, cookie, set-cookie, api_key, card_number, cvv, and any field named after a credential.
</details>

## Summary

Write logs as JSON lines with a short, stable event name and details in fields, so they can be queried and survive refactors. Put the request ID and trace ID on every line, using AsyncLocalStorage or child loggers. Use levels honestly and make them configurable at runtime. Redact secrets by key, never log whole objects, and treat personal data with care. Control volume with one wide event per request, sampling, and debug lines buffered per request and written only on failure. Write to stdout and let the platform collect.

## Quiz

1. What goes into `msg`, and what into fields?
2. What does AsyncLocalStorage do for logging?
3. Which level should a wrong password get?
4. Why can redaction by key name not catch everything?
5. How can you have debug detail for failed requests without logging debug for all?

<details><summary>Quiz answers</summary>

1. `msg`: a short, stable event name. Fields: every value, with stable names and types.
2. It carries request context through async calls, so every log line can include it without passing it around.
3. `info` or `warn`. It is expected and handled, not an error in your system.
4. Secrets inside string values, such as in messages or URLs, have no key to match.
5. Buffer debug lines per request and write them only when the request fails.

</details>

## Runnable code

- [code/logger.ts](code/logger.ts): A regex over text logs against a query over JSON, interleaved requests told apart by AsyncLocalStorage, a request object logged with and without redaction, and log volume with debug lines kept only for failures

---

← [Observability Basics](../01-observability-basics/) · [Log Aggregation](../03-log-aggregation/) →
