# HTTPS — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/02-https/code/tls-demo.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [cert.ts](cert.ts) | Helper: builds a self-signed certificate in plain Node, so no OpenSSL is needed |
| [tls-demo.ts](tls-demo.ts) | A real HTTPS server, and a client that accepts it, rejects an untrusted certificate, and rejects a wrong hostname |
