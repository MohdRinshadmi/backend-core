# Linting and Static Analysis — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A real ESLint rule
Implement the `process.env` rule as an ESLint plugin with tests using `RuleTester`, and publish it in a local workspace.

**Hint:** ESLint rules are objects with `meta` and `create(context)` returning visitors.

## 2. Layering rules
Enforce that `src/domain` never imports from `src/http` or `src/db` (Module 06, Topic 01), with dependency-cruiser or a custom rule.

## 3. Strictness migration
Write a script that adds `// @ts-expect-error` above every error after enabling a flag, counts them per directory, and tracks the number in CI.

## 4. Semgrep for security
Write Semgrep rules for SQL built with template strings and for `res.redirect(req.query.x)`, and run them on a sample app.
