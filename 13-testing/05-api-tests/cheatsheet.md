# API Tests — Cheat Sheet

```ts
// real HTTP, any free port
const server = createApp(); await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => server.close());

const res = await fetch(`${base}/orders`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(order) });
assert.equal(res.status, 201);
assert.match(res.headers.get("location")!, /^\/orders\/\w+$/);

// concurrency
const [a, b] = await Promise.all([send(), send()]);

// supertest (Express)
await request(app).post("/orders").set("Authorization", `Bearer ${t}`).send(order).expect(201);
// Fastify
const r = await app.inject({ method: "GET", url: "/me", headers: { authorization: `Bearer ${t}` } });
```

| Case | Expect |
|---|---|
| No / bad token | 401 |
| Someone else's resource | 404 (or 403) |
| Malformed JSON, bad fields | 400 + field errors |
| Created | 201 + `Location` |
| Deleted | 204, no body |
| Conflict, stale version | 409 |
| Too many requests | 429 + `Retry-After` |
| Body too large | 413 |
| Server error | 500, generic message + request ID |
