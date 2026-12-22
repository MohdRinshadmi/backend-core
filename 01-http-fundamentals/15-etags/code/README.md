# ETags — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/15-etags/code/etag-server.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [etag-server.ts](etag-server.ts) | Conditional GET with 304, and optimistic locking with If-Match, 412 and 428 |
