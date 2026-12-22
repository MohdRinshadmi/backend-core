# HTTP Methods — Cheat Sheet

| Method | Safe | Idempotent | Request body | Usual success |
|---|---|---|---|---|
| GET | ✅ | ✅ | no | 200 |
| HEAD | ✅ | ✅ | no | 200 |
| OPTIONS | ✅ | ✅ | no | 204 |
| POST | ❌ | ❌ | yes | 201 / 200 / 202 |
| PUT | ❌ | ✅ | yes | 200 / 201 / 204 |
| PATCH | ❌ | ❌ | yes | 200 / 204 |
| DELETE | ❌ | ✅ | rarely | 204 |

```bash
curl -X PUT   -H 'Content-Type: application/json' -d '{"name":"Ada"}' localhost:3000/users/1
curl -X PATCH -H 'Content-Type: application/json' -d '{"name":"Ada L."}' localhost:3000/users/1
curl -X DELETE -i localhost:3000/users/1
curl -I localhost:3000/users/1          # HEAD
curl -i -X OPTIONS localhost:3000/users/1
```
