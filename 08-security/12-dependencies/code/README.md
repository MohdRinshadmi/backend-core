# Dependencies and the Supply Chain — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/12-dependencies/code/supply-chain.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [supply-chain.ts](supply-chain.ts) | A small registry with a malicious version, the lock file, a waiting period, a check of new names, and a look at this repository's own lock file |
