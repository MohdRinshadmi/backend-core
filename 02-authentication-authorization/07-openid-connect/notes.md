# OpenID Connect — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
OAuth 2 = access. OIDC = access + identity.

## Two tokens, two readers
| | ID token | Access token |
|---|---|---|
| For | Your app | The API |
| Says | Who logged in | What may be done |
| Format | Always JWT | Anything |

## Validation
signature → `iss` → `aud` (and `azp` if several) → `exp` → `nonce` → create session

## Discovery
`<issuer>/.well-known/openid-configuration` → endpoints and `jwks_uri`

## Useful claims
`sub`, `email`, `email_verified`, `name`, `picture`, `auth_time`, `amr` (methods used), `hd` (Google Workspace domain)

## What trips people up
- `sub` is unique only within its issuer.
- `email` can change or be reassigned.
- `email_verified` is only as reliable as the provider.
- An ID token is not a session. Do not keep using it after login.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
