# Cross-Site Scripting (XSS) — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/03-xss/code/xss.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [xss.ts](xss.ts) | Attacks on text, attributes, links and data inside a script, the encoding that fits each, and a template that encodes by itself |
