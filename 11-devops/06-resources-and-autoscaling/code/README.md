# Resources and Autoscaling — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/06-resources-and-autoscaling/code/resources.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [resources.ts](resources.ts) | CPU throttling at 65% average use, simulated per millisecond, a heap limit above the container's limit, an HPA with and without a scale-down window, and the eviction order of QoS classes |
