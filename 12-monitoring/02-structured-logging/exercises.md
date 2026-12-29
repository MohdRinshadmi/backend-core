# Structured Logging — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/logger.ts`. Why does the regex miss two of the three failed payments over 100 EUR?
2. Why does the logger without context print lines that cannot be attributed, although the requests had IDs?
3. Why does the buffered logger write exactly 1,120 lines?

## B. Build

4. Extend `redact` so that it also masks values that look like bearer tokens or card numbers inside strings.
5. Add a `child(fields)` function to the logger that returns a logger with extra fields on every line.
6. Add sampling: keep all `error` and `warn`, all requests over 500 ms, and 5% of the rest. How many lines remain for the 1,000 requests?
7. Write an Express middleware that logs one event per request with route, status, duration and request ID, after the response is sent.

## C. Reason

8. A security review finds customer emails in your logs for the past two years. What do you do now, and what do you change?
9. A team logs every SQL query at `info` level. The log bill triples. What do you propose?
10. During an incident you need debug logs from one service, but debug is off. What should have been prepared?
