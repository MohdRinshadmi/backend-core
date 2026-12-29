# Continuous Delivery — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/09-continuous-delivery/code/delivery.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [delivery.ts](delivery.ts) | A rebuild that ships an untested dependency, four release strategies against a bad version, canary analysis on good releases, a column rename in one step and by expand and contract, and GitOps drift and config rollouts |
