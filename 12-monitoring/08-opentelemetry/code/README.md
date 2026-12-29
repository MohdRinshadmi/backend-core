# OpenTelemetry — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/08-opentelemetry/code/otel.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [otel.ts](otel.ts) | An API that is a no-op until an SDK is registered, simple and batch processors during a backend outage, a collector pipeline that filters, redacts and fans out to two backends, and logs and an exemplar that lead to a slow trace |
