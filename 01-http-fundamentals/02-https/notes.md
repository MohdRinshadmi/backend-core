# HTTPS — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
HTTPS = HTTP + TLS. Same messages, protected pipe, default port 443.

## The handshake in four lines
1. ClientHello: key share, supported ciphers, SNI.
2. ServerHello: key share, then certificate and a signature proving ownership of the private key.
3. Client checks name, dates and chain.
4. Both derive the same symmetric keys. Data flows.

## Who proves what
- **Certificate**: binds a public key to a hostname, signed by a CA.
- **Private key**: stays on the server; signing with it proves the certificate is yours.
- **CA**: vouches for the binding. Trusted because its root is already on your device.

## What trips people up
- A missing intermediate certificate works in some browsers and fails in curl.
- Names are matched against the SAN list, not CN.
- HTTPS is not end to end if a CDN or proxy terminates it.
- HSTS cannot be undone quickly, because browsers remember it.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
