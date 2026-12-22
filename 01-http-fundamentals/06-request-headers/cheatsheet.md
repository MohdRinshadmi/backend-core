# Request Headers — Cheat Sheet

| Header | Direction of meaning |
|---|---|
| `Accept` | What I can read |
| `Content-Type` | What I am sending |
| `Origin` | Which site's script is calling |
| `Referer` | Which page linked here |
| `If-None-Match` | Send only if changed |
| `If-Match` | Write only if unchanged |

```
Authorization: Basic base64(user:pass)
Authorization: Bearer <token>
Accept: text/html, application/json;q=0.9, */*;q=0.1
Range: bytes=0-1023
X-Forwarded-For: <client>, <proxy1>, <proxy2>     ← trust from the right only
```

```bash
curl -H 'Accept: application/json' -H 'X-Trace: 1' -v URL     # add
curl -H 'User-Agent:' URL                                     # remove a default
curl -u ada:secret URL                                        # Basic auth
```
