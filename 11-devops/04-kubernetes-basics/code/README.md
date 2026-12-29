# Kubernetes Basics — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/04-kubernetes-basics/code/control-loop.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [control-loop.ts](control-loop.ts) | A small cluster where a node dies and the loop repairs it, edge- against level-triggered controllers with lost events, a scheduler that packs by requests, and Service selectors with a typo |
