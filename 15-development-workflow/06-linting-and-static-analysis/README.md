# Topic 06 — Linting and Static Analysis

> Every bug a tool can find before the code runs is a bug no reviewer has to spot and no user has to hit. Formatters end style debates, linters catch suspicious patterns, and the type checker proves whole classes of mistakes impossible, if you turn it on.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**Spell check, grammar check, and a building inspector.**

Spell check (the formatter) fixes things without asking. Grammar check (the linter) underlines sentences that are probably wrong and lets you decide. The building inspector (the type checker) checks the plans against rules before anything is built: a staircase without a railing is rejected on paper, not after someone falls.

## Four kinds of tools

| Tool | Does | Examples |
|---|---|---|
| **Formatter** | Rewrites layout: indentation, quotes, line breaks. No opinions left to argue about | Prettier, Biome, dprint |
| **Linter** | Finds suspicious patterns and enforces conventions, many auto-fixable | ESLint + typescript-eslint, Biome, oxlint |
| **Type checker** | Proves that values are used according to their types | `tsc` |
| **Other analysers** | Security patterns, dead code, duplicated code, complexity, dependency rules | Semgrep, CodeQL, knip, dependency-cruiser, SonarQube |

Keep formatting and linting separate: the formatter owns layout, so turn off lint rules about style (`eslint-config-prettier`), or use one tool that does both (Biome).

## The type checker is the strongest analyser, when strict

From the script, eight files with a real bug each, checked by the real TypeScript compiler:

| Bug | `strict: false` | `strict: true` | + `noUncheckedIndexedAccess` |
|---|---|---|---|
| `u.manager.name` where `manager` is optional | missed | caught | caught |
| `items.find(...).price` | missed | caught | caught |
| `function total(lines)` called with a string | missed | caught | caught |
| `rates[country].toFixed()` on a `Record<string, number>` | missed | missed | caught |
| `xs[0].trim()` on a possibly empty array | missed | missed | caught |
| `e.message` in `catch (e)` | missed | caught | caught |
| `this.n++` inside a `function` callback | missed | caught | caught |
| `switch` missing a case of a union, no return | missed | caught | caught |
| **Total** | **0 of 8** | **6 of 8** | **8 of 8** |

With `strict: false`, TypeScript is mostly documentation. `strict: true` turns on `strictNullChecks`, `noImplicitAny`, `useUnknownInCatchVariables`, `noImplicitThis` and more. `noUncheckedIndexedAccess` adds `| undefined` to index access, because a key or index may not exist.

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "exactOptionalPropertyTypes": true   // stricter still; adopt when you can
  }
}
```

Types stop at the boundary: data from HTTP, files, databases and queues is `unknown` until validated at runtime (zod and similar, Module 03, Topic 02). Avoid `any` and non-null assertions (`!`), which switch the checker off; lint rules can forbid them.

## Type-aware lint rules

Some of the most valuable rules need type information. The classic is **floating promises**: an `async` call whose result is neither awaited nor handled, so its failure is never seen. From the script, a rule written against the TypeScript compiler's AST and type checker:

```ts
export async function checkout(email: string, amount: number) {
  chargeCard(amount);                    // ← flagged: app.ts:6
  await sendEmail(email);
  log("done");
  const ok = await chargeCard(amount);
  void sendEmail("audit@example.com");   // explicitly fire-and-forget: allowed
  sendEmail(email).catch(() => log("email failed"));  // handled
  return ok;
}
```

Only the dropped `chargeCard(amount)` is flagged: in production, a failed charge would go unnoticed while checkout reports success. The rule asks the checker for the call's type and flags a `Promise` used as a statement. typescript-eslint's `no-floating-promises` does this (and `no-misused-promises` catches the related `forEach(async ...)` case, which this small rule does not).

Rules worth enabling in a TypeScript backend:

| Rule | Catches |
|---|---|
| `@typescript-eslint/no-floating-promises`, `no-misused-promises` | Unhandled async failures |
| `@typescript-eslint/no-explicit-any`, `no-non-null-assertion` | Holes in type safety |
| `@typescript-eslint/switch-exhaustiveness-check` | Missing cases |
| `eqeqeq` | `==` coercion surprises |
| `no-restricted-imports` / `no-restricted-properties` | Layering rules, `process.env` outside config (Module 14, Topic 01) |
| `eslint-plugin-security`, Semgrep rules | Injection-prone patterns (Module 08) |

Write a custom rule when the team keeps making the same mistake in review: if a reviewer has said it three times, a machine should say it from now on.

## Adopting rules in an existing codebase

A new rule on an old codebase finds hundreds of violations. Fixing them all first blocks adoption forever. Use a **baseline** (also called a ratchet): record existing violations, fail CI only on new ones, and let the number go down. From the script, 300 existing violations:

| Change | CI |
|---|---|
| Nothing changed | pass |
| A PR adds one new violation | **fail** |
| A PR fixes ten old ones | pass, and the baseline shrinks by 10 |
| Code reindented or moved within a file | pass: keys use file, rule and trimmed code, not line numbers |

Tools: ESLint's `--max-warnings` per directory, eslint-plugin-baseline-style tools, Betterer, SonarQube's "new code" mode, and TypeScript's own migration helpers (`// @ts-expect-error` with a ticket). Alternatively enable a rule per directory, starting with new code.

## Where to run them

| Where | What | Why |
|---|---|---|
| Editor | everything, as you type | Instant feedback, auto-fix on save |
| Pre-commit hook | formatter and fast lint on staged files (Topic 07) | Seconds; keeps noise out of commits |
| CI | full lint, full type check, analysers | **The gate**: hooks can be skipped, CI cannot |

Make CI fail on lint and type errors. Warnings that never fail anything are ignored; either make a rule an error or delete it.

## In production

- A formatter runs on save and in CI (`--check`); nobody discusses style in review.
- `strict: true` (plus `noUncheckedIndexedAccess` for new projects), no `any` without a comment.
- Type-aware lint rules for promises and exhaustiveness.
- New rules come with a baseline or a per-directory rollout, never "fix 800 warnings first".
- CI is the gate; editors and hooks are for speed.
- Repeated review comments become custom rules.

## Common mistakes

- `strict: false` "for now", forever.
- Hundreds of warnings that nobody looks at.
- Lint rules that fight the formatter.
- `// eslint-disable` and `as any` everywhere without a reason.
- Only running tools in hooks, which can be bypassed.
- Trusting types for data that came from outside.

## Advantages and disadvantages

**Advantages**

- Whole classes of bugs found before runtime, for free on every change.
- Reviews focus on design instead of style.
- Consistent code across a team.

**Disadvantages**

- Configuration and upgrades take time; type-aware linting is slower.
- Over-strict or noisy rules annoy people into disabling them.

## When to use it, and when not

**Use it when**

- Always: formatter, linter, strict types, in CI.

**Avoid it when**

- Avoid rules with many false positives and little value; a rule that is disabled in every other file is worse than no rule.

## Interview questions

**What is the difference between a formatter and a linter?** A formatter rewrites code layout deterministically, with no judgement involved. A linter analyses code for suspicious patterns, bugs and convention violations, and reports them, fixing some automatically. Use both, with the formatter owning style.

**What does `strict: true` change in TypeScript?** It enables a family of checks, most importantly `strictNullChecks` (null and undefined must be handled), `noImplicitAny`, `useUnknownInCatchVariables`, `noImplicitThis` and strict function types. Without it, many common runtime errors type-check silently.

## Exercises

1. Why does `strict: true` not catch `rates[country].toFixed()`?
2. A team has 1,200 ESLint warnings and CI ignores warnings. What do you do?

<details><summary>Answers</summary>

1. By default, indexing a `Record<string, number>` with any string has type `number`, as if every key existed. `noUncheckedIndexedAccess` makes it `number | undefined`.
2. Decide per rule: make valuable rules errors with a baseline so the count only goes down, and delete rules nobody cares about. Warnings that never fail anything are noise.
</details>

## Summary

Formatters own layout, linters catch suspicious patterns, the type checker proves whole classes of bugs impossible. In the script, the real TypeScript compiler caught 0 of 8 real bugs with `strict: false`, 6 with `strict: true`, and all 8 with `noUncheckedIndexedAccess`. A type-aware rule written against the compiler's checker found the one dropped `chargeCard()` promise and ignored the awaited, voided and handled calls. Adopt new rules with a baseline: 300 old violations passed, one new one failed CI, and fixes shrank the baseline. Run tools in the editor and hooks for speed, and in CI as the gate.

## Quiz

1. What are the four kinds of static analysis tools?
2. Name three checks enabled by `strict: true`.
3. What is a floating promise, and why is it dangerous?
4. How do you adopt a new lint rule in a codebase with hundreds of violations?
5. Where is the real gate for lint and types?

<details><summary>Quiz answers</summary>

1. Formatters, linters, type checkers, other analysers (security, dead code, dependencies).
2. strictNullChecks, noImplicitAny, useUnknownInCatchVariables, noImplicitThis, strictFunctionTypes.
3. A promise whose result is neither awaited nor handled; its rejection goes unnoticed and the code continues as if it succeeded.
4. A baseline: record existing violations, fail only on new ones, let the count go down; or roll out per directory.
5. CI.

</details>

## Runnable code

- [code/static-analysis.ts](code/static-analysis.ts): Eight real bug patterns through the TypeScript compiler with loose and strict settings, a type-aware no-floating-promises rule, and a lint baseline in CI

---

← [Pull Requests and Code Review](../05-pull-requests-and-code-review/) · [Git Hooks and Automation](../07-git-hooks-and-automation/) →
