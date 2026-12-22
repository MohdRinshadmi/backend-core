# Password Hashing — Cheat Sheet

| Algorithm | Starting parameters |
|---|---|
| Argon2id | 19 MiB, 2 iterations, 1 lane |
| scrypt | N=2^17, r=8, p=1 |
| bcrypt | cost 10 or more |
| PBKDF2-SHA256 | 600,000 iterations |

Based on OWASP's published minimums. Check the current version, then tune on your hardware.

```ts
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
const salt = randomBytes(16);
scrypt(password.normalize("NFKC"), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => { … });
timingSafeEqual(a, b);        // lengths must be equal, or it throws
```

**Reset token:** 32 random bytes → email it → store its SHA-256 → expires in an hour → single use → end all sessions.
