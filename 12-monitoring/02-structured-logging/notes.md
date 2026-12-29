# Structured Logging — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One JSON object per line. `msg` = stable event name, values in fields. Context (requestId, trace_id) on every line.

## Context
AsyncLocalStorage at the request's start → the logger reads it after every await · or child loggers · OpenTelemetry adds trace IDs

## Safety
redact by key (password, token, authorization, cookie, card_number, cvv) · never whole objects · IDs instead of personal data

## Volume
one wide event per request · sample successes, keep errors · buffer debug per request, flush on failure

## What trips people up
- Regexes over prose break silently after a refactor.
- `error` for expected events hides the real ones.
- HTTP client errors contain request headers.
- Secrets inside strings escape key-based redaction.
- Synchronous, pretty logging in production slows the event loop.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
