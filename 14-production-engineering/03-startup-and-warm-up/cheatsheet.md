# Startup and Warm-up — Cheat Sheet

```ts
let ready = false;
server.listen(port);
await connectWithBackoff(() => db.connect());   // full jitter, report not ready meanwhile
await loadReferenceData();
await warmHotSet();                             // top N keys, permissions, templates
ready = true;
```

```ts
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function connectWithBackoff(fn: () => Promise<void>, cap = 30_000) {
  for (let a = 0; ; a++) { try { return await fn(); } catch { await sleep(Math.random() * Math.min(cap, 1000 * 2 ** a)); } }
}
```

```yaml
startupProbe:   { httpGet: { path: /ready, port: 3000 }, periodSeconds: 2, failureThreshold: 30 }   # up to 60 s to start
readinessProbe: { httpGet: { path: /ready, port: 3000 }, periodSeconds: 5 }
livenessProbe:  { httpGet: { path: /live,  port: 3000 }, periodSeconds: 10 }
```

Pool budget: `(maxReplicas + ceil(maxReplicas × maxSurge)) × poolMax` for every client type, summed, ≤ `max_connections − reserved`.

| Warm-up | Where |
|---|---|
| Preload hot data | before `ready = true` |
| Synthetic requests | before `ready = true` |
| Slow start | Envoy `slow_start_config`, ALB slow start, NGINX Plus `slow_start` |
| Shared cache | Redis instead of per-process |
| Pooler | PgBouncer, RDS Proxy |
