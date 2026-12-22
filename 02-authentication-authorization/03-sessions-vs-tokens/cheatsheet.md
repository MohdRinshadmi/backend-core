# Sessions vs Tokens — Cheat Sheet

| | Session | JWT |
|---|---|---|
| Carried as | ID, ~40 bytes | Claims + signature, 300–1,000+ bytes |
| Check | Store lookup | Signature + expiry |
| Revoke | Delete row | Wait, denylist, or rotate key |
| Data age | Live | As of issue |
| Leak of store or key | Sessions readable (if not hashed) | Attacker can create any identity |
| Failure | Store down → nobody logged in | Issuer down → no new tokens |

| Browser storage | XSS can read | CSRF applies |
|---|---|---|
| `localStorage` | yes | no |
| `HttpOnly` cookie | no | yes → `SameSite` |

```
Set-Cookie: __Host-sid=…; Path=/; Secure; HttpOnly; SameSite=Lax
Authorization: Bearer eyJ…
```
