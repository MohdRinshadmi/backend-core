# Cross-Site Scripting (XSS) — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Encode at output, to suit the place. Automatically, not from memory.

## Three kinds
Stored (database, hits everyone) · reflected (link) · DOM-based (only in the browser)

## Places
| Place | Protection |
|---|---|
| Text | Entities for `& < > " '` |
| Attribute | The same plus quotes |
| `href`, `src` | Parse the URL, list of schemes |
| In a script | JSON with `<` as `\u003c`, or `<script type="application/json">` |
| Wanted HTML | DOMPurify |

## Second layer
CSP with a nonce · `HttpOnly` · `nosniff` · Trusted Types · uploads on a different domain

## What trips people up
- React encodes text, but lets `javascript:` links from data depend on the version. Check them yourself.
- `<script type="application/json">` does not execute anything, but `</script>` ends it all the same.
- Sanitise as the last step. Whoever changes the HTML afterwards can open a hole again.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
