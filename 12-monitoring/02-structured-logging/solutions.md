# Structured Logging — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** After the refactor and in the other developer's line, the wording and format differ: `payment_failed customer=42 amount=310.00EUR` and `Payment for customer 99 failed - 150.00 EUR`. The regex only matches the original sentence.

**2.** The IDs existed in the request handler, but the logger never received them. Without AsyncLocalStorage or a child logger, the context is not on the line.

**3.** Every request writes one line at info or error: 1,000. The 10 failed requests also flush their 12 buffered debug lines: 120. Successful requests drop theirs.

## B. Build

**4.** After key redaction, replace string values with `/Bearer\s+[\w.-]+/g` → `Bearer [REDACTED]` and `/\b\d{13,19}\b/g` → `[CARD]`. Accept that pattern matching is a safety net, not a guarantee.

**5.** `const child = (extra) => (level, msg, fields = {}) => log(level, msg, { ...extra, ...fields })`.

**6.** 10 errors, plus about 5% of 990 successes ≈ 50, plus slow ones if any: around 60 lines instead of 1,000.

**7.** Record `const start = performance.now()`, then `res.on("finish", () => log.info({ route: req.route?.path, method: req.method, status: res.statusCode, ms: performance.now() - start }, "request"))`, inside the AsyncLocalStorage context.

## C. Reason

**8.** Treat it as an incident: find every system the logs were copied to, delete or anonymize where possible, check the legal duty to report. Then redact or hash emails at the source, add a check in CI and in the log pipeline, and shorten retention.

**9.** Turn them into metrics (query count and duration per statement type) and traces (database spans). Log only slow queries, with the statement shape and without values.

**10.** A runtime-changeable level per service (environment variable with a restart, an admin endpoint, or a config watch), and debug buffering per request, so failed requests already carry detail.
