# Cookies — Cheat Sheet

```
Set-Cookie: __Host-sid=<random>; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400
```

| Prefix | Browser insists on |
|---|---|
| `__Secure-` | `Secure` |
| `__Host-` | `Secure`, `Path=/`, no `Domain` |

```ts
res.setHeader("Set-Cookie", ["a=1; Path=/", "b=2; Path=/"]);        // several cookies → array
const jar = Object.fromEntries((req.headers.cookie ?? "").split(/;\s*/).filter(Boolean)
  .map((p) => { const i = p.indexOf("="); return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))]; }));
```

```bash
curl -c jar.txt -d 'user=ada' URL/login     # save cookies
curl -b jar.txt URL/me                      # send them
```

**Limits:** about 4 KB each, at least 50 per domain.
