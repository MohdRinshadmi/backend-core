# Event-Driven Architecture — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/07-event-driven-architecture/code/events.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [events.ts](events.ts) | New receivers without changing the sender, isolated failures, repeats and wrong order, and old event versions |
