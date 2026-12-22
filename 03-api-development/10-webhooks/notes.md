# Webhooks — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
"Don't call us, we'll call you", at least once, and not necessarily in order.

## Receiver, step by step
```
raw body → signature → timestamp → INSERT event id (ignore duplicates) → 200 → worker processes
```

## Order problems
Do not apply events blindly. Compare a version or timestamp, or treat the event as a hint and fetch the current state from the API.

## Sender
outbox table → worker → POST with timeout → 2xx is success → otherwise backoff over hours → disable and inform the customer

## What trips people up
- The framework parsed the JSON, and the raw body is gone.
- Returning 500 for events you do not care about: they are sent for days. Return 200.
- Doing slow work before answering.
- Test and live secrets mixed up.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
