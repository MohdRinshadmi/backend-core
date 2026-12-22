# BullMQ — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/03-bullmq/code/mini-bullmq.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [mini-bullmq.ts](mini-bullmq.ts) | The life of a BullMQ job rebuilt in small, and a stalled job caused by a blocked event loop in a real thread |
