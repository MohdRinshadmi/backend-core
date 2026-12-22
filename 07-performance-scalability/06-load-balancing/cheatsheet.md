# Load Balancing — Cheat Sheet

```nginx
upstream api {
  least_conn;                          # or: random two least_conn;
  server 10.0.0.1:3000 max_fails=3 fail_timeout=10s;
  server 10.0.0.2:3000 weight=2;
  keepalive 64;
}
server {
  location / {
    proxy_pass http://api;
    proxy_http_version 1.1; proxy_set_header Connection "";
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_next_upstream error timeout; proxy_next_upstream_tries 2;
  }
}
```

```ts
server.keepAliveTimeout = 65_000; server.headersTimeout = 66_000;   // longer than the balancer's 60 s
let ready = false;
app.get("/live", (_q, s) => s.sendStatus(200));
app.get("/ready", (_q, s) => s.sendStatus(ready ? 200 : 503));
process.on("SIGTERM", async () => { ready = false; await sleep(5000); server.close(() => process.exit(0)); });
```
