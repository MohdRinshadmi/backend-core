# HTTP Methods — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
URL = the noun. Method = the verb. Caches, proxies and browsers act on the verb.

## Two properties to memorise
- **Safe**: the client asks for no change. GET, HEAD, OPTIONS.
- **Idempotent**: repeating it leaves the same state. All safe methods, plus PUT and DELETE.

## Picking one
```
Only reading?                         GET
Server chooses the new URL?           POST /collection
Client knows the full URL and state?  PUT /collection/id
Changing some fields?                 PATCH /collection/id
Removing?                             DELETE /collection/id
None of these?                        POST /resource/id/action
```

## What trips people up
- PUT removes fields you leave out.
- PATCH is not automatically idempotent.
- A second DELETE returning 404 is still idempotent.
- `fetch` defaults to GET; forgetting `method` is a common bug.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
