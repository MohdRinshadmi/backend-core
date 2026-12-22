# The Event Loop — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Never hold the thread for long. 10 ms is already a lot.

## Order
current code → `nextTick` → microtasks → next callback. Then: timers → poll → check → …

## Who uses the pool
| libuv pool (4) | Kernel, without pool |
|---|---|
| `fs.*`, `dns.lookup`, zlib, `crypto.scrypt`, `pbkdf2` | TCP, HTTP, `dns.resolve` |

## Signs
- p99 high for **all** routes at once, even `/health`.
- CPU of the process near 100%, while the machine has free cores.
- Timeouts to a database that is quick itself. The answer has arrived, but nobody is reading it.

## Dangerous regular expressions
`/^(a+)+$/` against `"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!"`. Nested repetition plus a failure at the end. Limit the length, avoid such patterns, or use RE2.

## What trips people up
- `array.sort()` with a million entries, or large `JSON.stringify` in logging.
- `for await` over something that is already there does not go through the loop each time.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
