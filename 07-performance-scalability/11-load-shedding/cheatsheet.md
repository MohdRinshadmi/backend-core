# Load Shedding and Backpressure — Cheat Sheet

```ts
let active = 0; const MAX = 200;
app.use((req, res, next) => {
  if (req.path === "/live" || req.path === "/ready") return next();
  const share = active / MAX;
  if (share >= 1 || (share > 0.7 && priority(req) >= 3)) return res.set("Retry-After", String(1 + Math.floor(Math.random() * 5))).sendStatus(503);
  active++;
  res.once("close", () => active--);          // "close" also comes if the client aborts
  next();
});
```

```nginx
limit_conn_zone $server_name zone=all:1m;
limit_conn all 500; limit_conn_status 503;
```

| Sign | Overloaded, if |
|---|---|
| Waiting time in the queue | > 100 ms for several seconds |
| Event loop p99 | > 200 ms |
| Waiting for the pool | > 50 ms |
| Requests in progress | > limit found by test |
