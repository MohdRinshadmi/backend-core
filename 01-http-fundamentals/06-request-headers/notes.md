# Request Headers — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Headers are `Name: value` lines between the request line and the blank line. Everything in them comes from the client, so verify it.

## Groups
- **Routing:** `Host`
- **Identity:** `Authorization`, `Cookie`
- **Body:** `Content-Type`, `Content-Length`, `Transfer-Encoding`
- **Negotiation:** `Accept`, `Accept-Encoding`, `Accept-Language`
- **Conditional:** `If-None-Match`, `If-Match`, `If-Modified-Since`, `Range`
- **Context:** `Origin`, `Referer`, `User-Agent`
- **Proxies:** `X-Forwarded-For`, `X-Forwarded-Proto`, `Forwarded`

## In Node
- `req.headers` has lowercase keys.
- `req.rawHeaders` keeps the original case and order.
- Repeated headers are joined with `, `; repeated `Cookie` with `; `.

## What trips people up
- `Referer` is misspelled in the standard. Copy the mistake.
- Building a password-reset link from `Host` lets an attacker receive the token.
- `Accept` missing means "anything".

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
