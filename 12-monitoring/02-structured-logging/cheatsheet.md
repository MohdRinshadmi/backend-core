# Structured Logging — Cheat Sheet

```ts
import pino from "pino";
export const log = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "shop-api", version: process.env.GIT_SHA, env: process.env.NODE_ENV },
  redact: { paths: ["*.password", "*.token", "req.headers.authorization", "req.headers.cookie", "*.cardNumber"], censor: "[REDACTED]" },
  timestamp: pino.stdTimeFunctions.isoTime,
});

log.info({ route: "/checkout", status: 200, ms: 84, orderId: "o_91" }, "request");
log.error({ err, orderId: "o_91" }, "payment failed");      // err → { type, message, stack }
const reqLog = log.child({ requestId });                    // context for one request
```

```ts
import { AsyncLocalStorage } from "node:async_hooks";
const ctx = new AsyncLocalStorage<{ requestId: string }>();
app.use((req, _res, next) => ctx.run({ requestId: req.get("x-request-id") ?? crypto.randomUUID() }, next));
const logger = pino({ mixin: () => ctx.getStore() ?? {} });   // added to every line
```

```bash
node server.js | npx pino-pretty                          # readable locally
kubectl logs deploy/api | jq 'select(.level >= 50)'       # pino: 50 = error
```

| Level | pino number | Meaning |
|---|---|---|
| fatal | 60 | process will exit |
| error | 50 | needs attention |
| warn | 40 | handled surprise |
| info | 30 | business event |
| debug | 20 | developer detail |
