# Continuous Integration — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/08-continuous-integration/code/pipeline.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [pipeline.ts](pipeline.ts) | A pipeline graph with its critical path, a dependency cache over 30 commits, tests split over 4 runners in two ways, flaky tests in numbers, and affected-only testing in a monorepo |
