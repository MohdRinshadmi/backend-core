# API Keys and Service Authentication — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Best secret = no secret. Second best = short-lived. Third = long-lived, hashed, scoped and easy to rotate.

## API key life
```
create (show once) → store sha256 + prefix → use in a header → track last use → rotate → revoke
```

## What to sign
timestamp + method + path + query + hash of the **raw** body. Anything left out can be changed by an attacker.

## Why two keys at once
new key created → deployed everywhere → old one shows no more use → old one revoked. No downtime.

## Service meshes
A mesh (Istio, Linkerd) gives each workload a certificate and renews it automatically. mTLS without changing code. You still need authorization rules.

## What trips people up
- Verifying a body that was parsed and written again.
- `===` for comparing signatures.
- Keys in URLs end up in logs.
- "Internal network" is not authentication.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
