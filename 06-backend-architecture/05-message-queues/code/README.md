# Message Queues — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/05-message-queues/code/queue.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [queue.ts](queue.ts) | A small broker with acks, visibility timeout, retries with backoff and a dead-letter queue |
