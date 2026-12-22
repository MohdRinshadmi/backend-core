# Memcached vs Redis — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/08-memcached-vs-redis/code/leases.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [leases.ts](leases.ts) | Leases that stop stale writes and stampedes, and how many keys move when a cache server is lost |
