# Idempotency — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
After a timeout you do not know whether it worked. Make "try again" harmless.

## Natural or engineered
| Already idempotent | Needs help |
|---|---|
| `SET x = 5` | `x = x + 5` |
| `DELETE id 7` | `INSERT` without a unique key |
| `PUT` whole document | Send an email, charge a card |

## The key protocol
```
claim (atomic INSERT)
 ├ new            → do the work → store response in the same transaction
 ├ finished       → return stored response
 ├ in progress    → 409
 └ other body     → 422
```

## Delivery
at most once (may lose) · at least once (may repeat) · **at least once + idempotent = effectively once**

## What trips people up
- A key created inside the retry loop.
- A crash between the effect and recording it.
- Storing a temporary error as the final answer.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
