# Timeouts and Retries — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Give up in time. Try again rarely, later, and not together.

## Can it be repeated?
| Answer | Repeat |
|---|---|
| 408, 429, 502, 503, 504 | Yes, with a pause |
| 500 | Perhaps, if idempotent |
| Connection refused | Yes: it never arrived |
| Timeout, connection broken | Only if idempotent |
| 400, 401, 403, 404, 409, 422 | No |

## Three kinds of jitter
Full: `random(0, d)` · equal: `d/2 + random(0, d/2)` · decorrelated: `random(base, 3 × last)`. Full is a good standard.

## Order of timeouts
browser 10 s > gateway 8 s > service 5 s > database 3 s

## Metastable failure
trigger (short peak) → timeouts → retries → more load → more timeouts → … stays, even after the trigger has gone. Way out: cut the load radically, and let it back in slowly.

## What trips people up
- An aborted HTTP request does not stop the work on the other side, unless that checks for it.
- In the test everything is quick. Try it with an artificial delay.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
