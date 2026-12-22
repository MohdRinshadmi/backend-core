# Replication and Sharding — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/10-replication-and-sharding/code/replicas-and-shards.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [replicas-and-shards.ts](replicas-and-shards.ts) | Replication lag and its cure, writes lost in a failover, and how much data moves when a shard is added |
