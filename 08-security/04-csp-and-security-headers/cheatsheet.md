# CSP and Security Headers — Cheat Sheet

```ts
const nonce = randomBytes(16).toString("base64");   // for every answer
res.setHeader("Content-Security-Policy", [
  `script-src 'nonce-${nonce}' 'strict-dynamic'`,
  "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'",
].join("; "));
```

```http
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Cross-Origin-Opener-Policy: same-origin
```

```http
# trying it out
Reporting-Endpoints: csp="https://shop.example/csp-reports"
Content-Security-Policy-Report-Only: script-src 'nonce-…' 'strict-dynamic'; report-to csp
```

```bash
curl -sI https://example.com | grep -iE 'content-security|strict-transport|x-content|referrer|x-powered'
```

| Error in the console | Solution |
|---|---|
| Refused to execute inline script | Put the nonce on it, or move it to a file |
| Refused to execute inline event handler | `addEventListener` |
| Refused to frame | `frame-src` (what you embed) or `frame-ancestors` (who embeds you) |
