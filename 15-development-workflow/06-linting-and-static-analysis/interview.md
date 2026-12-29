# Linting and Static Analysis — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between a formatter and a linter?
2. Why use TypeScript's strict mode?
3. Where should lint and type checks run?

## Intermediate

4. What is a type-aware lint rule? Give an example.
5. What does `noUncheckedIndexedAccess` do?
6. How do you handle a lint rule with many existing violations?

## Advanced

7. What are the limits of static types in a backend?
8. How would you write a custom rule for a recurring review comment?
9. How do you keep linting fast in a large monorepo?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A formatter rewrites layout deterministically; a linter reports suspicious patterns and conventions, sometimes fixing them.

**2.** Without it, null/undefined and implicit any errors type-check; with it, whole classes of runtime errors are caught.

**3.** Editor and pre-commit for speed, CI as the gate.

**4.** A rule that uses the type checker, e.g. no-floating-promises: it flags calls returning a Promise used as a statement.

**5.** Index access on records and arrays includes `undefined` in its type, so missing keys must be handled.

**6.** A baseline or ratchet: fail only on new violations, let the count go down; or enable per directory.

**7.** Types vanish at runtime: external data must be validated; `any`, assertions and wrong library types create holes; types cannot express every business rule.

**8.** Find the AST pattern (with the type checker if needed), write the rule with tests, run it with a baseline, explain it in the message.

**9.** Lint only changed files locally, cache results (`--cache`), use faster tools (Biome, oxlint) for syntax rules and type-aware rules in CI, and use the build graph to lint only affected packages.

</details>
