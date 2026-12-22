# Circuit Breakers and Bulkheads — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/10-circuit-breakers/code/breaker.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [breaker.ts](breaker.ts) | A circuit breaker with all three states and a simulated clock, a bulkhead that keeps a hanging service in its compartment, and a fallback |
