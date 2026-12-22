# Background Jobs — Cheat Sheet

```ts
// in the request: one transaction
await db.tx(async (t) => {
  const order = await t.insertOrder(input);
  await t.insertJob({ type: "mail.confirm", payload: { v: 1, orderId: order.id } });
});
res.status(201).json(order);
```

```ts
// in the worker
const handlers: Record<string, (payload: unknown, job: Job) => Promise<void>> = {
  "mail.confirm": confirmMail,
  "invoice.create": createInvoice,
};
```

```http
POST /exports        → 202, Location: /jobs/7f3c
GET  /jobs/7f3c      → 200 {"state":"running","progress":40}
GET  /jobs/7f3c      → 200 {"state":"done","result":"/files/export.csv"}
```

| Question | Yes → |
|---|---|
| Does the customer need the result to continue? | In the request |
| Is it slow, or does it call somebody else? | Job |
| Does it only write to your own database? | Same transaction |
