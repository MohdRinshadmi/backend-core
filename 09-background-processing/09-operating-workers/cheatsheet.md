# Operating Workers — Cheat Sheet

```ts
let stopping = false;
const running = new Map<number, { attempts: number; done: Promise<void> }>();   // an entry is removed when its job ends

process.on("SIGTERM", async () => {
  if (stopping) return;
  stopping = true;                                                    // the loop takes nothing new
  const all = Promise.allSettled([...running.values()].map((r) => r.done)).then(() => true);
  const inTime = await Promise.race([all, new Promise((r) => setTimeout(r, 50_000, false))]);
  if (!inTime) for (const [id, { attempts }] of running)               // only what is still mine (Topic 02)
    await db.query("UPDATE jobs SET state = 'ready', lease_until = NULL WHERE id = $1 AND attempts = $2 AND state = 'running'", [id, attempts]);
  process.exit(0);
});
```

```dockerfile
CMD ["node", "dist/worker.js"]     # not "npm start"
```

```yaml
spec:
  terminationGracePeriodSeconds: 60   # own deadline: 50 s
  containers:
    - name: worker
      livenessProbe:
        httpGet: { path: /healthz, port: 9000 }   # 200 only if the queue was asked successfully in the last 60 s
```

```ts
type Payload = { v: 1; name: string } | { v: 2; first: string; last: string };
const upgrade = (p: Payload) => (p.v === 1 ? { v: 2 as const, first: p.name.split(" ")[0], last: p.name.split(" ").slice(1).join(" ") } : p);
```

| | Formula |
|---|---|
| Busy slots | arrival rate × duration |
| Slots needed | busy / 0.7 |
| Time to clear | backlog / (slots / duration − arrival rate) |
| Connections | processes × pool ≤ limit of the database |
