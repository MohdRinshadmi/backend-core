# Redis — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/03-redis/code/mini-redis.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [mini-redis.ts](mini-redis.ts) | A tiny Redis server and client over TCP: the real protocol, expiry, atomic counters, locks, a leaderboard and pipelining |
