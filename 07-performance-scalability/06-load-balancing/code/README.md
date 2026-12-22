# Load Balancing — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/06-load-balancing/code/balancer.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [balancer.ts](balancer.ts) | Four algorithms against one slow server, the trap of the server that fails quickly, and health checks with a real proxy |
