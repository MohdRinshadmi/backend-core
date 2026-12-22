# Dangerous Input — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/09-dangerous-input/code/input.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [input.ts](input.ts) | Path traversal against four versions of a check, prototype pollution, a regex whose time explodes, and a decompression bomb |
