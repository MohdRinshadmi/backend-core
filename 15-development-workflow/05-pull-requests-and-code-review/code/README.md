# Pull Requests and Code Review — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 15-development-workflow/05-pull-requests-and-code-review/code/review.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. Part 2 is a model whose assumptions are printed with the result.

| File | What it shows |
|------|---------------|
| [review.ts](review.ts) | A CODEOWNERS matcher with the last-match rule and an ordering mistake, a model of defects that slip through review by pull request size, and a review bot for size labels and descriptions |
