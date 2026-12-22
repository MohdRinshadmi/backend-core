# Service Communication and API Gateways — Cheat Sheet

```ts
const left = deadline - Date.now();
const res = await fetch(url, {
  signal: AbortSignal.timeout(Math.min(left, 300)),
  headers: { traceparent, "x-deadline": String(deadline), authorization: token },
});

const [product, reviews] = await Promise.allSettled([getProduct(id), getReviews(id)]);
if (product.status === "rejected") throw new HttpError(502, "product unavailable");      // essential
const list = reviews.status === "fulfilled" ? reviews.value : null;                      // useful
```

| Style | Tool |
|---|---|
| Question, public | REST |
| Question, internal and frequent | gRPC |
| Work for one receiver | Queue (Topic 05) |
| Fact for many | Event log (Topics 06, 07) |

| Task | Where |
|---|---|
| Is the token genuine? | Gateway, and again in the service |
| May this user see order 7? | Order service |
| Combine three answers | BFF |
