# Layers, Ports and Adapters — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/01-layers-and-ports/code/ports-and-adapters.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [ports-and-adapters.ts](ports-and-adapters.ts) | One use case with two stores and an HTTP adapter, and a contract test that keeps the fake honest |
