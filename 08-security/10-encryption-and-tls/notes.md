# Encryption and TLS in Practice — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Proven building blocks, correctly assembled. Most mistakes are with nonces, tags and keys.

## Rules for AES-GCM
12 bytes of nonce, random, new each time · store the 16-byte tag and check it · context as AAD · a version with it

## Keys
Main key in the KMS → data key per record → data. Changing: rewrite only the data keys.

## TLS
1.3 (1.2 as a fallback) · check the certificate, also internally · renew automatically · mTLS between services

## What trips people up
- Random nonces with GCM are safe up to about 2³² encryptions per key. With envelope encryption you never get near that.
- `final()` is what checks the tag. Do not use data from `update()` before that.
- Compressing before encrypting can reveal content by its length (CRIME, BREACH).
- Set `authTagLength` when decrypting, or shortened tags may be accepted.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
