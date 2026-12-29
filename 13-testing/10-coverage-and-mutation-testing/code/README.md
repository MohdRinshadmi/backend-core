# Coverage and Mutation Testing — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/10-coverage-and-mutation-testing/code/mutation.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [mutation.ts](mutation.ts) | Real V8 line coverage (through node:inspector) of three test suites for one pricing module, a small mutation tester with 33 mutants, the survivors of each suite, a brute-force check that the last survivors are equivalent, and a cost model |
