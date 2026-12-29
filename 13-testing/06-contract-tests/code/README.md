# Contract Tests — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/06-contract-tests/code/contracts.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [contracts.ts](contracts.ts) | Two consumers record contracts against a mock provider, five provider versions verified against both contracts over real HTTP with a can-deploy result, and a strict reader against a tolerant reader |
