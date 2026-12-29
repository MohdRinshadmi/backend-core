# Configuration — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Config diff in pull requests
Write a CI step that renders the effective configuration for every environment and posts the diff on the pull request, secrets masked.

**Hint:** the schema plus each environment's file and manifest is enough. Run the loader in "dry" mode.

## 2. Gradual dynamic config
Extend part 3 so a push goes to 5% of instances, waits for error rates to stay normal, then 50%, then 100%, and rolls back on its own.

## 3. Unknown-variable detection
Improve the typo detector with edit distance (Levenshtein ≤ 2) and a prefix (`APP_`) so only your own variables are checked.

## 4. Config as a typed module
Generate the TypeScript type, the `.env.example` and the documentation table from one schema definition.
