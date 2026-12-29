# Structured Logging — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Migrate a service
Take a service with `console.log` text logs. Move it to pino with JSON, request IDs through AsyncLocalStorage, redaction and one request event. Write down every query that became possible.

## 2. A leak scanner
Write a filter for your log pipeline that detects likely secrets (JWTs, AWS keys, card numbers with a Luhn check, private keys) in any field, masks them, and counts them per service.

**Hint:** gitleaks and trufflehog have pattern lists you can reuse.

## 3. Logging overhead
Measure requests per second of a small HTTP server with no logging, `console.log` with `JSON.stringify`, pino sync, and pino with a transport in a worker thread.

## 4. A schema for logs
Define a JSON schema for your company's log events with required fields. Validate a sample of real logs against it and report which services break it.
