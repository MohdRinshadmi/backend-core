# gRPC — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A shared `.proto` contract + generated code + binary messages + HTTP/2.

## Four kinds of call
| Kind | Example |
|---|---|
| Unary | Get an order |
| Server streaming | Follow an order's progress |
| Client streaming | Upload measurements |
| Bidirectional | Chat, live translation |

## Evolution rules
- New field → new number.
- Removed field → `reserved` its number and name.
- Never change a type or number.
- Numbers 1–15 take one byte, so give them to frequent fields.
- Zero and "missing" look the same unless you write `optional`.

## Deadlines
Set by the first caller, reduced along the way. When it passes, everyone stops.

## What trips people up
- Failures appear as HTTP 200, with the real status in trailers.
- `int64` becomes a string in JSON.
- A 4 MB limit for received messages by default.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
