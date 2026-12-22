# Threat Modeling — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/01-threat-modeling/code/threat-model.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [threat-model.ts](threat-model.ts) | A threat model as data with the STRIDE questions and a ranking, and one attack against all eight combinations of three defences |
