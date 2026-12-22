# Sessions — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Cookie = key. Store = value. The key is random, so it means nothing without the store.

## Lifecycle
```
login → new random ID → store {user, expiry} → cookie
request → look up hash(ID) → check both expiries → extend idle time
logout → delete row → clear cookie
```

## Attack → defence
| Attack | Defence |
|---|---|
| Fixation | New ID at login |
| Theft through XSS | `HttpOnly` |
| Theft on the network | `Secure`, HSTS |
| Guessing | 128+ random bits |
| Store leak | Keep only `sha256(ID)` |
| CSRF | `SameSite`, tokens |

## What trips people up
- Sticky sessions hide the problem until the next deploy.
- Roles copied into a session become outdated.
- Anonymous sessions for every visitor and bot can fill your store. Create them only when needed.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
