# Event Sourcing — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/11-event-sourcing/code/event-store.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [event-store.ts](event-store.ts) | An account stored as events: rules, version conflicts, time travel, snapshots, old event versions and a new report |
