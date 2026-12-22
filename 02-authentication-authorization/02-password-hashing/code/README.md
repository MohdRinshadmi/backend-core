# Password Hashing — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/02-password-hashing/code/password.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [password.ts](password.ts) | scrypt with versioned parameters, constant-time checks, equal timing for unknown users, and upgrade at login |
