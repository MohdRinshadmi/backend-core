# Scaling Up and Out — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/05-scaling/code/scaling.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [scaling.ts](scaling.ts) | Limits by Amdahl and Gunther, two real servers losing a session, and an autoscaler that swings until it learns patience |
