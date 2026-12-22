# CSP and Security Headers — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
CSP says which scripts may run. An injected one does not have the nonce.

## A good starting point
`script-src 'nonce-…' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`

## Not covered by `default-src`
`base-uri` · `form-action` · `frame-ancestors`

## Other headers
HSTS · `nosniff` · `Referrer-Policy` · `Permissions-Policy` · COOP · `no-store`

## Nonce or hash?
| | Nonce | Hash |
|---|---|---|
| Page is | created for each request | static, from the CDN |
| Cache | no shared one | yes |

## What trips people up
- A nonce makes modern browsers ignore `'unsafe-inline'`. So you can leave it in for very old ones.
- Two CSP headers both apply. A script has to satisfy each, so a second one can only make it stricter.
- Inline `style` attributes are controlled by `style-src`, and are much less dangerous than scripts.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
