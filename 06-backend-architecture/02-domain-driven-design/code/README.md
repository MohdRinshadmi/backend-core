# Domain-Driven Design — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/02-domain-driven-design/code/aggregate.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [aggregate.ts](aggregate.ts) | An order that protects its own rules, a Money value object, a version check, and a translator between two contexts |
