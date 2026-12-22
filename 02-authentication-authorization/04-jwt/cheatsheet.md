# JSON Web Tokens — Cheat Sheet

```
base64url(header) . base64url(payload) . base64url(signature)
{"alg":"ES256","kid":"2026-01"}   {"iss","sub","aud","exp","iat","jti"}
```

| Claim | Meaning |
|---|---|
| `iss` | Who issued it |
| `sub` | About whom |
| `aud` | For whom |
| `exp` / `nbf` / `iat` | Expires / not before / issued (seconds) |
| `jti` | Unique ID |

```ts
// Production: the jose library
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwks = createRemoteJWKSet(new URL("https://auth.example.com/.well-known/jwks.json"));
const { payload } = await jwtVerify(token, jwks, {
  issuer: "https://auth.example.com", audience: "orders-api", algorithms: ["ES256"],
});
```

```bash
echo 'eyJzdWIiOiI0MiJ9' | base64 -d        # read a payload
```
