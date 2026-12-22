# Response Headers — Cheat Sheet

| Goal | Header |
|---|---|
| Force a download | `Content-Disposition: attachment; filename="a.pdf"` |
| Point to the new resource | `Location: /orders/7` |
| Tell a client to wait | `Retry-After: 30` |
| Only HTTPS from now on | `Strict-Transport-Security: max-age=31536000` |
| Limit script sources | `Content-Security-Policy: default-src 'self'` |
| No framing | `Content-Security-Policy: frame-ancestors 'none'` |
| No type guessing | `X-Content-Type-Options: nosniff` |
| Show timing in DevTools | `Server-Timing: db;dur=12.5` |

```ts
res.setHeader("Vary", "Accept-Encoding");
res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
res.end(body);
res.removeHeader("X-Powered-By");
```

```bash
curl -I URL        # headers via HEAD
curl -sD - -o /dev/null URL   # headers via GET
```
