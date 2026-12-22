# RBAC, ABAC and ReBAC — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/11-access-control-models/code/policy.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [policy.ts](policy.ts) | Roles with conditions, tenant isolation, separation of duties and deny by default, checked as a table |
