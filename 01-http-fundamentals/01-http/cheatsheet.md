# HTTP — Cheat Sheet

## Message shapes
```
REQUEST                          RESPONSE
GET /path?q=1 HTTP/1.1           HTTP/1.1 200 OK
Host: host                       Content-Type: application/json
Accept: application/json         Content-Length: 20
<blank line>                     <blank line>
<optional body>                  <body>
```

## Methods
| Method | Purpose | Safe | Idempotent | Body |
|--------|---------|------|-----------|------|
| GET | read | ✅ | ✅ | no |
| HEAD | read headers only | ✅ | ✅ | no |
| OPTIONS | ask capabilities | ✅ | ✅ | no |
| POST | create / action | ❌ | ❌ | yes |
| PUT | replace | ❌ | ✅ | yes |
| PATCH | partial update | ❌ | ❌ | yes |
| DELETE | remove | ❌ | ✅ | maybe |

## Status codes (families)
```
1xx  informational   100 Continue · 101 Switching Protocols
2xx  success         200 OK · 201 Created · 204 No Content
3xx  redirect        301 Moved · 302 Found · 304 Not Modified
4xx  client error    400 Bad Request · 401 Unauthorized · 403 Forbidden
                     404 Not Found · 405 Method Not Allowed · 429 Too Many
5xx  server error    500 Internal · 502 Bad Gateway · 503 Unavailable · 504 Timeout
```

## Versions
```
1.1  text, keep-alive, mandatory Host, chunked
2    binary, multiplexing, HPACK header compression
3    QUIC over UDP, no TCP head-of-line blocking
```

## curl flags
```
-v            verbose (see request + response headers)
-i            include response headers in output
-I            HEAD request (headers only)
-L            follow redirects
-X METHOD     set method
-d 'data'     send body (implies POST)
-H 'K: V'     add header
--http2       force HTTP/2
--next        second request on same connection
-w '%{time_total}'   timing
-o /dev/null -s      discard body, silent
```

## Raw request by hand
```bash
printf 'GET / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' | nc example.com 80
```

## Node quick refs
```ts
// server
import http from "node:http";
http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true }));
}).listen(3000);

// client
const r = await fetch("https://api.github.com/zen");
r.status; r.headers.get("content-type"); await r.text();
```

## Golden rules
- Fastest request = **cached**; next = **reused connection**.
- `GET` = safe + idempotent, **never** changes state.
- Body ends via `Content-Length` **or** chunked encoding.
- `Host` header **required** in 1.1.
- Real status codes — never `200` an error.
- HTTPS always; never trust client input; no secrets in URLs.
