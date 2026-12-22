# Cookies — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
```
Set-Cookie: sid=abc; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=86400     server → browser
Cookie: sid=abc                                                                browser → server
```

## Attributes by question
- **Who can read it?** `HttpOnly`
- **Over what?** `Secure`
- **From where?** `SameSite`
- **To where?** `Domain`, `Path`
- **How long?** `Max-Age` (wins over `Expires`); without either, until the browser session ends

## SameSite
| Value | Link from another site | Form POST from another site | Image or fetch from another site |
|---|---|---|---|
| Strict | not sent | not sent | not sent |
| Lax | sent | not sent | not sent |
| None | sent | sent | sent, unless third-party cookies are blocked |

## What trips people up
- Leaving out `Domain` is **stricter** than setting it.
- Session-restore features can keep "session cookies" alive for weeks.
- `site` and `origin` differ: `a.example.com` and `b.example.com` are the same site.
- Cross-origin `fetch` needs `credentials: "include"` and matching CORS headers.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
