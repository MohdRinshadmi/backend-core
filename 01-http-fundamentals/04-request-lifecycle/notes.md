# HTTP Request Lifecycle — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
```
DNS → TCP → TLS → CDN → LB → proxy → middleware → handler → DB → back again
```

## Where time goes
- Every setup step costs whole **round trips**, and distance sets their price.
- A warm connection skips DNS, TCP and TLS completely.
- In the app, the database is usually the slowest part.

## Middleware order
request ID → logging → error handler → security headers → rate limit → auth → body parsing → validation → handler

## Failure vocabulary
- `ENOTFOUND`: DNS failed.
- `ECONNREFUSED`: the host is up and nothing listens on that port.
- `ETIMEDOUT`: no answer at all.
- `ECONNRESET`: the other side closed the connection suddenly.

## What trips people up
- curl's timing values are cumulative, not per stage.
- An inner timeout must be shorter than the outer one.
- After `await next()`, your middleware runs again on the way out.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
