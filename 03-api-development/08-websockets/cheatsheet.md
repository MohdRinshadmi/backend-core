# WebSockets — Cheat Sheet

```ts
// browser: reconnect with backoff and jitter
let attempt = 0, lastId = 0;
function connect() {
  const ws = new WebSocket(`wss://app.example.com/ws?after=${lastId}`);
  ws.onopen = () => { attempt = 0; };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); lastId = m.id; render(m); };
  ws.onclose = () => setTimeout(connect, Math.random() * Math.min(30_000, 1000 * 2 ** attempt++));
}
```

| Close code | Meaning |
|---|---|
| 1000 | Normal |
| 1001 | Going away (deploy, tab closed) |
| 1006 | Connection lost; never actually sent |
| 1008 | Policy violation, such as failed auth |
| 1009 | Message too big |
| 1011 | Server error |

```nginx
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_read_timeout 75s;
```

```bash
npx wscat -c wss://host/path
```
