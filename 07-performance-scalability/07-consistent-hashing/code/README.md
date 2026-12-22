# Consistent Hashing — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/07-consistent-hashing/code/ring.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [ring.ts](ring.ts) | Modulo, ring and rendezvous compared: how much moves, how even it is, who takes over in a failure, replicas, weights and hot keys |
