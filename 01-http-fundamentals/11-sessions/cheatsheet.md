# Sessions — Cheat Sheet

```ts
import { createHash, randomBytes } from "node:crypto";
const id = randomBytes(32).toString("base64url");
const key = "sess:" + createHash("sha256").update(id).digest("hex");
```

```
SET sess:<hash> '{"userId":42}' EX 1800      create with a 30-minute idle timeout
GET sess:<hash>                              load
EXPIRE sess:<hash> 1800                      extend on activity
DEL sess:<hash>                              log out
SADD user:42:sessions <hash>                 index, for "log out everywhere"
```

| Kind of app | Idle | Absolute |
|---|---|---|
| Bank, admin | 5–15 min | 8 h |
| Normal web app | 30 min – 1 day | 1–7 days |
| Social, "remember me" | weeks | 30–90 days |

These are starting points. Choose by risk.
