# Layers, Ports and Adapters — Cheat Sheet

```
orders/
  core/        place-order.ts, order.ts, ports.ts      no outside imports
  adapters/    orders.postgres.ts, orders.http.ts, orders.memory.ts
  index.ts     the public face of this feature
main.ts        connects everything
```

```ts
interface Clock { now(): Date }
const systemClock: Clock = { now: () => new Date() };
const fixed = (iso: string): Clock => ({ now: () => new Date(iso) });
```

| Belongs to | Examples |
|---|---|
| Transport | Status codes, headers, parsing, authentication |
| Core | Rules, calculations, permissions on objects |
| Infrastructure | SQL, retries, serialisation, provider clients |

| Smell | Fix |
|---|---|
| `req` in a service | Pass plain values |
| SQL in a handler with rules | Move rules to a use case, SQL to an adapter |
| 12 mocks in one test | The unit does too much |
