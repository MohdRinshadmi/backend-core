# Service Communication and API Gateways — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
For each call ask: do I need the answer now, and what if it never comes?

## Time in chains
in a row: sum of all · in parallel: the slowest one · with a tail: the more calls, the more likely one of them is slow

## Kinds of dependency
| Kind | If it is missing |
|---|---|
| Essential | Error, quickly and clearly |
| Useful | Leave the part out, or show an old value |
| Not urgent | Put it on a queue |

## The gateway does
TLS · identity · rate limit · routing · request ID · size limits · logs

## What trips people up
- `Promise.all` fails as soon as one fails. `Promise.allSettled` waits for all.
- A cancelled request continues in the other service, unless you pass the `signal` and the server reacts to the closed connection.
- A timeout does not mean "it did not happen". Repeat only what is idempotent.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
