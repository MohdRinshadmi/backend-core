# Keep-Alive — Cheat Sheet

```ts
import http from "node:http";
const agent = new http.Agent({ keepAlive: true, maxSockets: 50, maxFreeSockets: 10 });   // share one
server.keepAliveTimeout = 65_000;  // load balancer idle timeout + a margin
server.headersTimeout = 66_000;
```

```nginx
upstream app { server 127.0.0.1:3000; keepalive 32; }
location / { proxy_pass http://app; proxy_http_version 1.1; proxy_set_header Connection ""; }
```

```bash
curl -v URL URL 2>&1 | grep -i re-us       # proof of reuse
ss -tn state established | wc -l           # open connections (Linux)
netstat -ano | findstr ESTABLISHED         # Windows
```

| Error | Likely cause |
|---|---|
| Rare `ECONNRESET` or 502 | App closes idle connections before the proxy does |
| `EMFILE` | Too many open sockets; connections not reused |
| Requests hang | Pool used up by unread bodies |
