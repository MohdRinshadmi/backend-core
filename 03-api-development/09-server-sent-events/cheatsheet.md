# Server-Sent Events — Cheat Sheet

```ts
// server
res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
res.write(`id: ${id}\nevent: price\ndata: ${JSON.stringify(data)}\n\n`);
const beat = setInterval(() => res.write(": ping\n\n"), 15_000);
res.on("close", () => clearInterval(beat));
```

```ts
// browser
const es = new EventSource("/events", { withCredentials: true });   // only needed across origins
es.addEventListener("price", (e) => update(JSON.parse(e.data)));
es.onerror = () => { if (es.readyState === EventSource.CLOSED) showOffline(); };
```

```bash
curl -N http://localhost:3000/events                         # -N: do not buffer
curl -N -H 'Last-Event-ID: 41' http://localhost:3000/events
```

| | Polling | SSE | WebSocket |
|---|---|---|---|
| Direction | pull | server → client | both |
| Reconnects itself | – | ✅ | ❌ |
| Binary | ✅ | ❌ | ✅ |
