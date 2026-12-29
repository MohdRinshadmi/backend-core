# Kubernetes Networking — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 11-devops/07-kubernetes-networking/code/networking.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [networking.ts](networking.ts) | Keep-alive clients that ignore new pods, DNS lookups with ndots:5, Ingress path matching, and NetworkPolicies that forget DNS |
