# Distributed Tracing — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/07-distributed-tracing/code/tracing.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [tracing.ts](tracing.ts) | Four real HTTP services that propagate `traceparent`, a waterfall of 11 spans, the same request with parallel calls, a trace broken by a missing header, and head against tail sampling |
