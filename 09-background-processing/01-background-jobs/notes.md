# Background Jobs — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Answer first, work later, but write down the work **before** answering.

## Three ways
| | Fast | Survives a crash | Repeats |
|---|---|---|---|
| In the request | no | the client sees it | no |
| Fire and forget | yes | **no** | no |
| Stored job | yes | yes | yes |

## A good job
small (IDs) · self-contained · one task · repeatable · versioned · without secrets

## Telling the client
202 + `Location` → poll, SSE or mail. A pure side effect: 201 stays 201.

## What trips people up
- The worker sees the state of *now*, not that of the order. If the price from back then matters, put it in.
- "Background" does not mean "unimportant". Nobody sees its errors, so it needs an alarm.
- Tests pass with jobs run inline, and fail in reality because of the missing commit.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
