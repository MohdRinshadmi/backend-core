# Webhooks — Cheat Sheet

| Answer | Sender does |
|---|---|
| 2xx | Done |
| 3xx | Usually a failure: redirects are not followed |
| 4xx, 5xx, timeout | Retries with backoff |
| 410 | Many senders stop and remove the endpoint |

```ts
app.post("/webhooks/pay", express.raw({ type: "application/json" }), (req, res) => {
  if (!verifyWebhook(secret, headersOf(req), req.body)) return res.status(401).end();   // req.body is a Buffer here
  const isNew = saveEvent(req.header("webhook-id"), req.body);      // INSERT … ON CONFLICT DO NOTHING
  res.status(200).end();
  if (isNew) queue.add("process-event", { id: req.header("webhook-id") });
});
```

If the process may die between answering and queueing, let a worker read unprocessed rows from the table instead.

```bash
cloudflared tunnel --url http://localhost:3000       # public URL for local testing
stripe listen --forward-to localhost:3000/webhooks/pay
```
