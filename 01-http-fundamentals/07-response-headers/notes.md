# Response Headers — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Status line → headers → blank line → body. Once the body starts, the headers are final.

## The minimum for every response
```
Content-Type: application/json; charset=utf-8
Cache-Control: no-store          (or a deliberate caching policy)
X-Content-Type-Options: nosniff
X-Request-Id: …
```

## Extra for HTML
`Strict-Transport-Security`, `Content-Security-Policy` (with `frame-ancestors`), `Referrer-Policy`, `Permissions-Policy`.

## `Vary` rule
If a request header changes the body, name it in `Vary`.

## In Node
- `setHeader` can be called until `writeHead` or the first `write`.
- `writeHead` merges with headers set earlier and takes priority.
- After sending, `ERR_HTTP_HEADERS_SENT`.

## What trips people up
- `"വിദ്യ".length` is not its byte length.
- Without `Content-Length`, Node uses chunked encoding.
- CSP does not replace escaping. It is a second line of defence.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
