# Monolith vs Microservices — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/03-monolith-vs-microservices/code/boundaries.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [boundaries.ts](boundaries.ts) | A checker for module borders that finds forbidden imports, foreign tables and cycles, plus the price of a network call |
