# HTTP Status Codes — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
First digit = whose turn it is to act.

## Pairs that get confused
| Pair | Difference |
|---|---|
| 401 / 403 | Who are you? / I know you, and no |
| 400 / 422 | Cannot parse / parsed but invalid |
| 404 / 410 | Not found / gone for good |
| 301 / 308 | May become GET / method kept |
| 302 / 303 | Temporary / "now GET this" after a POST |
| 502 / 504 | Bad reply from upstream / no reply in time |
| 409 / 412 | Clashes with state / your `If-Match` failed |

## Retry?
- Yes, with backoff: 429, 502, 503, 504, for idempotent requests.
- Perhaps once: 500, 408.
- No: every other 4xx. Change the request first.

## What trips people up
- `fetch` does **not** throw on 404 or 500. Check `res.ok`.
- A 301 is remembered by browsers and is hard to undo.
- 304 is a success for the cache, not an error.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
