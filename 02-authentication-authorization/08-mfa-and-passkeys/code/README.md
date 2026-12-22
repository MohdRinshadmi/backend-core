# MFA and Passkeys — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/08-mfa-and-passkeys/code/totp.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [totp.ts](totp.ts) | TOTP from scratch, checked against the RFC's published values, with replay protection and clock drift |
