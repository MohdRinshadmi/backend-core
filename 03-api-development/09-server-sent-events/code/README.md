# Server-Sent Events — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/09-server-sent-events/code/sse.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [sse.ts](sse.ts) | A stream that survives a disconnect: missed events are replayed using Last-Event-ID |
