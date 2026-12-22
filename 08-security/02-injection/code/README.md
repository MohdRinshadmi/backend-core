# Injection — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/02-injection/code/injection.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [injection.ts](injection.ts) | SQL injection with UNION, blind and second order, sorting by a list, operators in document queries, and commands in a shell, each with the safe version |
