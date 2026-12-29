# Coverage and Mutation Testing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Per-test coverage
Extend the script so that it records which tests cover which lines (take precise coverage after each test), and runs only those tests for each mutant. Measure the speed-up.

## 2. Diff coverage in CI
Write a script that reads `git diff origin/main` and an lcov file, and prints the uncovered changed lines with a pass or fail threshold.

**Hint:** lcov `DA:<line>,<count>` records give per-line counts.

## 3. Stryker on a real module
Run Stryker on one module of a real project with `coverageAnalysis: "perTest"`. Classify every survivor as a missing test or an equivalent mutant, and fix the missing tests.

## 4. AST-based mutation
The script mutates text with a regular expression. Rewrite it with the TypeScript compiler API, so it can mutate only inside function bodies and never inside strings or comments.
