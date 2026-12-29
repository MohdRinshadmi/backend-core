# Coverage and Mutation Testing — Cheat Sheet

```bash
# coverage, V8-based
node --test --experimental-test-coverage
node --test --experimental-test-coverage --test-coverage-branches=80 --test-coverage-include='src/**'
npx c8 --reporter=text --reporter=lcov node --test
npx vitest run --coverage                     # provider: "v8" (default) or "istanbul"
NODE_V8_COVERAGE=./cov node app.js            # raw V8 coverage JSON

# coverage of changed lines only
diff-cover coverage/lcov.info --compare-branch=origin/main --fail-under=80

# mutation testing
npx stryker init
npx stryker run
npx stryker run --incremental                 # reuse results for unchanged code
npx stryker run --mutate "src/pricing/**/*.ts"
```

```js
// stryker.config.mjs
export default {
  testRunner: "vitest",                // or jest, mocha, command
  coverageAnalysis: "perTest",         // run only the tests that cover each mutant
  mutate: ["src/**/*.ts", "!src/**/*.test.ts"],
  thresholds: { high: 80, low: 60, break: 50 },
  incremental: true,
};
```

| Metric | Counts |
|---|---|
| Line / statement | ran at least once |
| Branch | each side of `if`, `?:`, `&&`, `\|\|`, `??` |
| Function | called at least once |
| Mutation score | killed mutants / all mutants |

| Mutant result | Means |
|---|---|
| Killed | a test failed: the behavior is checked |
| Survived | all tests passed: add a test, or it is equivalent |
| No coverage | no test runs that code at all |
| Timeout | the mutant looped forever (counts as killed) |

| Common mutators | |
|---|---|
| Equality | `>=` → `>`, `===` → `!==` |
| Logical | `&&` → `\|\|` |
| Arithmetic | `+` → `-`, `*` → `/` |
| Conditional | condition → `true` / `false` |
| Literals | `"x"` → `""`, `true` → `false` |
| Block | function body emptied |
