# Load Shedding and Backpressure — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/11-load-shedding/code/shedding.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [shedding.ts](shedding.ts) | The same overload with an unlimited queue, a short queue, newest first and priorities, and a real server that refuses in time |
