# Rate Limiting — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/08-rate-limiting/code/limiters.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [limiters.ts](limiters.ts) | Four algorithms with a simulated clock, the burst at the border, two servers that count separately, and middleware with correct headers |
