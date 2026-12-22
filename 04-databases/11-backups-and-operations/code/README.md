# Backups and Daily Operations — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/11-backups-and-operations/code/restore.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [restore.ts](restore.ts) | Backup, log replay to the moment before a bad DELETE, and rescue of the lost rows without losing newer ones |
