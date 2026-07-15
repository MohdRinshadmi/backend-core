# HTTP — Notes

Condensed study notes. Full explanations live in [README.md](README.md).

## Core idea
HTTP = **stateless, text-based, request–response** protocol for fetching/sending resources. Client asks first; server answers once; server remembers nothing between requests.

## Where it sits
```
HTTP  ← you write this (app layer)
TLS   ← encryption (HTTPS only)
TCP   ← reliable, ordered byte stream
IP    ← routing to the host
Link  ← physical wire/wifi
```
HTTP defines the *text*; TCP moves the *bytes*; IP *routes* them.

## Message anatomy
**Request**
```
METHOD /path?query HTTP/1.1   ← start line
Header-Name: value            ← headers
                              ← BLANK LINE (\r\n\r\n)
optional body
```
**Response**
```
HTTP/1.1 200 OK               ← status line
Header-Name: value
                              ← BLANK LINE
body
```
- Lines end in `\r\n`.
- Blank line separates headers from body.
- Body end is known via **`Content-Length`** or **`Transfer-Encoding: chunked`**.

## Key properties
- **Stateless** → any server can serve any request → horizontal scaling.
- **Client-driven** → server can't push in classic HTTP (need WebSockets/SSE for push).
- **Extensible** → unknown headers are ignored, so new features don't break old clients.
- **Cacheable** → responses can be reused (biggest performance lever).

## Versions (semantics stable, wire changes)
| Ver | Key change |
|---|---|
| 0.9 | one line: `GET /page`, HTML only |
| 1.0 | headers, status codes, POST |
| 1.1 | **keep-alive**, chunked, mandatory `Host`, caching |
| 2 | **binary**, **multiplexing**, HPACK header compression |
| 3 | **QUIC over UDP**, no TCP head-of-line blocking |

## Request flow (mental model)
DNS → TCP handshake → (TLS handshake) → send request → server processes → send response → reuse/close connection.

## Things that trip people up
- `Host` header is **required** in HTTP/1.1 (one IP hosts many sites).
- `GET` must be **safe** (no state change) and **idempotent**.
- Don't return `200 OK` for errors — use real status codes.
- Never put secrets in the **URL** (leaks to logs/history/Referer).
- Statelessness means **you** must re-send auth every request.

## Performance one-liners
- Fastest request = the one you never make (**cache**).
- Second fastest = **reuse** an open connection (keep-alive / HTTP/2).
- **Round trips** dominate small requests, not bandwidth.
- Compression cuts text 70–90%.

## Security one-liners
- Always **HTTPS**.
- **Never trust** client-sent headers/body/cookies — validate server-side.
- Keep `GET` side-effect-free (else CSRF + cache poisoning).

## See also
- [cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
- Next topic: **02 — HTTPS**
