# Feature Flags — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/02-feature-flags/code/flags.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [flags.ts](flags.ts) | A coin flip per request against hash bucketing, a ramp from 1% to 100%, two experiments with and without a per-flag salt, a flag-service outage with remote and local evaluation, a kill switch, and flag debt |
