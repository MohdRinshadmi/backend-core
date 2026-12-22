# Same-Origin Policy and CORS — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
The browser protects reading. CORS opens it, per origin.

## Origin or site?
| | `https://shop.example` and `https://api.shop.example` |
|---|---|
| Origin | different |
| Site | the same |

## Flow
Simple: send → check the answer. Otherwise: `OPTIONS` → allowed? → send → check the answer

## With cookies
Exact origin + `Allow-Credentials: true` + `credentials: "include"` in the client. `*` is refused.

## What CORS is not
No login · no protection against CSRF · no effect outside the browser

## What trips people up
- The preflight has no token. Put CORS before the login check.
- An error without CORS headers looks like a CORS problem.
- Redirects during a preflight are an error. A missing slash at the end of an address can be enough.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
