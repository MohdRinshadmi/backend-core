# Refresh Tokens — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Access token: short, used everywhere, not revocable. Refresh token: long, used in one place, revocable.

## Flow
```
401 from API → POST /token (refresh) → new access + new refresh → repeat the original request once
```

## Rotation state machine
```
unused ─use→ used (successor issued)
used   ─use→ ALARM: revoke family
```

## Where clients keep them
| Client | Place |
|---|---|
| Browser | `HttpOnly; Secure; SameSite=Strict` cookie with a narrow `Path`, or a BFF |
| iOS, Android | Keychain, Keystore |
| CLI | OS credential store |
| Server | Encrypted in the database |

## What trips people up
- Two tabs refreshing together look like theft.
- A lost response leaves the client with a used token.
- Family lifetime must be fixed at login, or it never ends.
- Mark as used atomically: `WHERE used_at IS NULL`.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
