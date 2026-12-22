# Webhooks — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/10-webhooks/code/webhooks.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [webhooks.ts](webhooks.ts) | A sender with retries and a receiver that survives forged, old, duplicate and out-of-order events |
