# The Event Loop — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/02-event-loop/code/event-loop.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [event-loop.ts](event-loop.ts) | The order of callbacks, a blocked server measured from outside, work in portions, starving microtasks and the thread pool |
