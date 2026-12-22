# Sessions vs Tokens — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/03-sessions-vs-tokens/code/compare.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [compare.ts](compare.ts) | The same user fired and demoted under sessions, plain tokens, and tokens with a validAfter check |
