# MFA and Passkeys — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Know + have + are. Two of *different* kinds.

## TOTP in one line
`code = truncate(HMAC-SHA1(secret, floor(time / 30))) mod 10^6`

## TOTP server rules
encrypt the secret · accept ±1 step · never accept a counter twice · limit attempts · activate only after the first correct code

## Passkey in two lines
- Register: device creates a key pair for the domain; the server keeps the public key.
- Login: server sends a random challenge; the device signs challenge + origin after a fingerprint or PIN.

## Strength
SMS < TOTP < push with number matching < passkey or security key

## Login states
```
anonymous → password ok (limited, 5 minutes) → second factor ok → full session
```

## What trips people up
- Granting the full session before the second factor.
- The support desk that removes MFA after a friendly phone call.
- WebAuthn needs HTTPS or `localhost`.
- Phones with the wrong time produce wrong codes.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
