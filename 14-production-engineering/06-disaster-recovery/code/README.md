# Disaster Recovery — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/06-disaster-recovery/code/dr.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [dr.ts](dr.ts) | Writes lost with an asynchronous replica, recovery time for four strategies, DNS TTLs after a switch, and a split brain with and without fencing |
