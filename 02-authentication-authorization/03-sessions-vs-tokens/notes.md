# Sessions vs Tokens — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Session = reference. Token = value. Reference: always current, needs a lookup. Value: self-sufficient, can be outdated.

## Opaque tokens exist too
A token does not have to be a JWT. A random string looked up at the auth server behaves like a session with a different header.

## Choosing
```
Own website                    session cookie
Mobile app                     short access + refresh token
Many internal services         gateway turns session into short JWT
Third-party access             OAuth 2
```

## Ways to revoke a JWT
1. Wait for expiry: keep it at minutes.
2. Denylist by `jti` until expiry.
3. Per-user "not valid before" time.
4. Rotate the signing key: logs everyone out, for emergencies.

## What trips people up
- "Stateless scales better" is rarely the bottleneck.
- Cookie or header is a separate question from session or JWT.
- A JWT in `localStorage` is readable by any script on the page.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
