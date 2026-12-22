# CQRS — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/10-cqrs/code/cqrs.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [cqrs.ts](cqrs.ts) | Commands with rules, a projection for reading with a stored position, waiting for one's own change, and a rebuild with a new column |
