# OpenID Connect — Cheat Sheet

```
scope=openid email profile   &nonce=<random>      (in addition to the OAuth parameters)
```

```ts
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const { payload } = await jwtVerify(idToken, jwks, {
  issuer: ["https://accounts.google.com", "accounts.google.com"],
  audience: process.env.GOOGLE_CLIENT_ID,
});
if (payload.nonce !== session.nonce) throw new Error("nonce mismatch");
const user = await findOrCreate(payload.iss!, payload.sub!);      // not by email
```

| Symptom | Cause |
|---|---|
| `aud` mismatch | Wrong client ID, often the mobile and web IDs mixed up |
| `iss` mismatch | Trailing slash, or the wrong tenant |
| Signature fails after weeks | Keys were rotated and your copy is old |

```bash
curl -s https://accounts.google.com/.well-known/openid-configuration
```
