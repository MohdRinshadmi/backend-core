# Cross-Site Request Forgery (CSRF) — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
The cookie says who. It does not say that this person wanted it.

## Defences
| | Closes | Leaves open |
|---|---|---|
| `SameSite=Lax` | Foreign forms | GET, subdomains |
| `Sec-Fetch-Site` / `Origin` | Foreign and same site | GET |
| Token tied to the session | The same | GET |
| Asking for the password again | Everything, for this action | Inconvenient |

## Recommendation
`__Host-` cookie with `Lax` + central check of the origin + no changes by GET

## What trips people up
- Same *site* is not same *origin*. Subdomains count as friends.
- Old browsers without `Sec-Fetch-Site`: take `Origin`. If both are missing, refuse.
- Method override (`?_method=DELETE`) can turn a GET into something else again.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
