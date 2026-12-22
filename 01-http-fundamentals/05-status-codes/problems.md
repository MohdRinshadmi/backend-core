# HTTP Status Codes — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Error handling library
Design `HttpError` and an error middleware that outputs `application/problem+json`, includes a request ID, logs 5xx with a stack and 4xx without, and never leaks internal messages.

## 2. A polite client
Extend `code/retry.ts`: total time budget, full-jitter backoff, respect for `Retry-After`, and no automatic retry of POST unless it has an idempotency key.

## 3. Async job API
`POST /exports` → 202, `GET /exports/:id` → status, then 303 to the finished file. Decide the code for a failed job and defend it.

**Hint:** fetching the status of a failed job is itself a successful request.

## 4. Error budget
From an access log, compute the percentage of 5xx per endpoint per minute and report when it exceeds 1%. Should 429 and 499 count?
