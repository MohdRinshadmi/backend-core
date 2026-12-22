# JSON Web Tokens — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Anyone can read it. Only the key owner can create it. Nobody can change it unnoticed.

## Verify in this order
1. Three parts, sensible size.
2. Algorithm is on **my** list.
3. Key found by `kid` among **my** trusted keys.
4. Signature correct.
5. `exp`, `nbf` with a little tolerance.
6. `iss` and `aud` exactly as expected.
7. Now use the claims.

## HS256 or ES256/RS256/EdDSA
| | Shared secret | Key pair |
|---|---|---|
| Who can verify | Holders of the secret | Anyone |
| Who can forge | **The same people** | Only the private key holder |
| Use | One service alone | Everything else |

## Rotation
publish new → wait for caches → sign with new → wait one token lifetime → remove old

## What trips people up
- `exp` is in **seconds**; `Date.now()` is in milliseconds.
- `decode()` in libraries does not verify. `verify()` does.
- Payloads appear in logs. Treat the whole token as a secret.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
