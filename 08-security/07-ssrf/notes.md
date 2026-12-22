# Server-Side Request Forgery (SSRF) — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Do not check the text, but the address that you really connect to.

## The way
Parse → scheme and port → resolve once → check all addresses → connect to the checked one → the same for each redirect → limits

## Ways past simple filters
Number or hex · IPv6 · own domain · redirect · rebinding · `user@host` in the URL

## Second layer
Own network without internal access · egress proxy · IMDSv2 · login for internal services

## What trips people up
- `new URL` normalises IPv4, but a name remains a name. Only DNS reveals where it leads.
- `fetch` follows redirects by itself. Use `redirect: "manual"`.
- A proxy in the environment (`HTTPS_PROXY`) resolves names itself. Then your check has no effect, and the proxy has to do it.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
