# Configuration — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/01-configuration/code/config.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [config.ts](config.ts) | Six mistakes read ad hoc against one validated schema, four layers with provenance, and a bad dynamic config push to 60 instances with and without last known good |
