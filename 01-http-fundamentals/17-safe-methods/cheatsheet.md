# Safe Methods — Cheat Sheet

| Task | Wrong | Right |
|---|---|---|
| Log out | `GET /logout` | `POST /logout` |
| Delete | `GET /posts/5/delete` | `DELETE /posts/5` |
| Verify email | GET consumes the token | GET shows a button, POST consumes it |
| Unsubscribe | GET unsubscribes | POST; mail clients use `List-Unsubscribe-Post` |
| Export data | `GET /export` starts a job | `POST /exports`, then GET the result |

```html
<form method="post" action="/logout"><button>Log out</button></form>
```

```ts
const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);
if (!SAFE.has(req.method!)) requireCsrfProtection(req);
```
