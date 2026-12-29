# Probes and Rolling Updates — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/05-probes-and-rolling-updates/code/rollout.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [rollout.ts](rollout.ts) | Real HTTP pods removed during traffic in three ways, a rolling update of a broken version with and without readiness, a liveness probe that turns a slow database into a restart storm, and a slow starter saved by a startup probe |
