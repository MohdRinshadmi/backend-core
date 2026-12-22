# REST — Cheat Sheet

| Task | Request | Success |
|---|---|---|
| List | `GET /orders?status=open&limit=20` | 200 |
| Read | `GET /orders/42` | 200 |
| Create | `POST /orders` | 201 + `Location` |
| Replace | `PUT /orders/42` | 200 or 204 |
| Change | `PATCH /orders/42` | 200 or 204 |
| Remove | `DELETE /orders/42` | 204 |
| Action | `POST /orders/42/cancel` | 200 |
| Long job | `POST /reports` | 202 + status URL |

```json
{ "id": "ord_9f2", "total": { "amount": 4999, "currency": "GBP" }, "created_at": "2026-01-31T09:30:00Z" }
```

**Review checklist:** nouns · right method · right status · one error format · pagination on every list · ownership check · no raw rows · documented.
