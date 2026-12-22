# Keep-Alive — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/12-keep-alive/code/keepalive-bench.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [keepalive-bench.ts](keepalive-bench.ts) | Counts TCP connections and compares time with and without keep-alive |
