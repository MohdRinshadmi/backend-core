# Memory and Streams — Cheat Sheet

```ts
// limit the size while reading
async function readLimited(req: AsyncIterable<Buffer>, max: number) {
  const parts: Buffer[] = []; let n = 0;
  for await (const c of req) { if ((n += c.length) > max) throw new HttpError(413); parts.push(c); }
  return Buffer.concat(parts).toString("utf8");      // put together first, then decode
}
```

```bash
node --max-old-space-size=1536 app.js        # MB, for a container with 2 GB
node --heapsnapshot-signal=SIGUSR2 app.js    # kill -USR2 <pid> writes a snapshot
node --heapsnapshot-near-heap-limit=1 app.js # one shortly before the crash
node --trace-gc app.js
```

```sql
BEGIN; DECLARE c CURSOR FOR SELECT * FROM orders; FETCH 1000 FROM c;   -- repeat until empty
```

| Leak | Remedy |
|---|---|
| `Map` as a cache | LRU with a limit and expiry |
| `emitter.on` per request | `once`, `off`, `{ signal }` |
| `setInterval` | `clearInterval`, `.unref()` |
