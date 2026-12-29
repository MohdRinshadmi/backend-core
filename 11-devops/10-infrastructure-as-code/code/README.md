# Infrastructure as Code — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/10-infrastructure-as-code/code/terraform.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [terraform.ts](terraform.ts) | A first apply in dependency order, changes in place and by replacement, drift that gets reverted, a rename that would delete a database, `prevent_destroy`, and two applies without a lock |
