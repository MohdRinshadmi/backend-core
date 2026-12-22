# Kafka and Event Logs — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/06-kafka/code/log.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [log.ts](log.ts) | A partitioned log with keys, consumer groups, offsets, replay and compaction |
