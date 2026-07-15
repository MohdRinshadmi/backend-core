# HTTP — Code

Runnable examples. Requires Node 18+ (for built-in `fetch`).

```bash
# no install needed; run TS directly with tsx
npx tsx server.ts        # basic server on :3000
npx tsx httpeek.ts       # mini-project request inspector on :3000
npx tsx client.ts        # fetch + raw-socket client demos
npx tsx parse.ts         # HTTP request parser demo
bash raw-request.sh      # talk HTTP by hand with nc/curl
```

| File | What it shows |
|------|---------------|
| [server.ts](server.ts) | Minimal raw-Node HTTP server: routing, JSON, body reading, 404/405 |
| [httpeek.ts](httpeek.ts) | Mini project — request inspector (inspect/status/delay/echo) |
| [client.ts](client.ts) | `fetch` client + timeout + a raw `net.Socket` HTTP client |
| [parse.ts](parse.ts) | Parse a raw HTTP request string into method/path/headers/body |
| [raw-request.sh](raw-request.sh) | See the wire protocol with `nc` and `curl -v` |
