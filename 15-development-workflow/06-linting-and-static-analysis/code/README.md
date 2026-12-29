# Linting and Static Analysis — Code

Needs Node 22+ and one `npm install` at the repo root (it uses the `typescript` package). Run from the repo root:

```bash
npx tsx 15-development-workflow/06-linting-and-static-analysis/code/static-analysis.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [static-analysis.ts](static-analysis.ts) | Eight real bug patterns through the TypeScript compiler with loose and strict settings, a type-aware no-floating-promises rule, and a lint baseline in CI |
