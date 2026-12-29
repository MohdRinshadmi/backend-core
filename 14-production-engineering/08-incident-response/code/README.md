# Incident Response — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/08-incident-response/code/incidents.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [incidents.ts](incidents.ts) | Mitigate first against diagnose first over 1,000 incidents, a timeline built from raw events with its durations, and why mean time to recovery misleads |
