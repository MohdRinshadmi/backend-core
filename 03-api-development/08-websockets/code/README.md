# WebSockets — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/08-websockets/code/ws-server.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [ws-server.ts](ws-server.ts) | A WebSocket server from scratch: handshake, frames, broadcast, slow-client protection and an origin check |
