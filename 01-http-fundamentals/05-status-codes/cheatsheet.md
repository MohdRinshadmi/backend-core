# HTTP Status Codes — Cheat Sheet

```
200 OK            201 Created + Location   202 Accepted       204 No Content    206 Partial
301 moved         302 found                303 see other      304 not modified  307/308 keep method
400 unparsable    401 no identity          403 not allowed    404 not found     405 + Allow
409 conflict      410 gone                 412 precondition   413 too large     415 wrong type
422 invalid       429 + Retry-After
500 bug           502 bad upstream         503 unavailable    504 upstream timeout
```

| Situation | Code |
|---|---|
| Queued a long job | 202 |
| Duplicate email on sign-up | 409 |
| Missing required field | 422 (or 400) |
| Expired token | 401 |
| Someone else's private document | 404 |
| Planned maintenance | 503 + `Retry-After` |

```bash
curl -s -o /dev/null -w '%{http_code}\n' URL
```
