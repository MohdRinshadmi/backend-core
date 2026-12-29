# Continuous Integration — Cheat Sheet

```yaml
on: [pull_request, push]
permissions: { contents: read }
concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }   # stop outdated runs
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy: { matrix: { shard: [1, 2, 3, 4] } }
    steps:
      - uses: actions/checkout@<sha>
      - uses: actions/setup-node@<sha>
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx vitest run --shard=${{ matrix.shard }}/4
```

```yaml
# Explicit cache with a fallback
- uses: actions/cache@<sha>
  with:
    path: ~/.npm
    key: npm-${{ runner.os }}-node22-${{ hashFiles('package-lock.json') }}
    restore-keys: npm-${{ runner.os }}-node22-
```

```bash
npx turbo run test --filter=...[origin/main]   # affected packages only
npx nx affected -t test
npx playwright test --shard=2/4
```

| Symptom | Look at |
|---|---|
| slow | critical path, cache hit rate, queue time |
| red without a change | flaky tests, unpinned versions, external services |
| green PRs, red main | merge queue |
