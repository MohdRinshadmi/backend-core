# Cross-Site Request Forgery (CSRF) — Cheat Sheet

```ts
const OWN = new Set(["https://shop.example"]);
app.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.path.startsWith("/webhooks/")) return next();              // they have a signature
  const site = req.headers["sec-fetch-site"];
  const ok = site ? site === "same-origin" : OWN.has(req.headers.origin ?? "");
  return ok ? next() : res.status(403).end();
});
```

```http
Set-Cookie: __Host-session=…; Path=/; Secure; HttpOnly; SameSite=Lax
```

| Situation | Choice |
|---|---|
| Page and API on one origin | `Lax` + `Sec-Fetch-Site` |
| Page and API on two subdomains | Also allow `same-site`, and compare `Origin` with a list |
| Embedded in foreign pages | `SameSite=None; Secure; Partitioned`, and a token |
| Bearer token in JavaScript | No CSRF protection needed, but be careful about XSS |

```bash
# must give 403
curl -i -X POST https://shop.example/transfer -b 'session=…' -H 'Sec-Fetch-Site: cross-site' -H 'Origin: https://evil.example'
```
