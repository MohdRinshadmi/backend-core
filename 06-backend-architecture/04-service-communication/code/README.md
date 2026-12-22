# Service Communication and API Gateways — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/04-service-communication/code/gateway.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [gateway.ts](gateway.ts) | A backend for frontend over three services: calls in parallel, optional parts, deadlines and request IDs |
