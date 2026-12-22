# Uploads — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Never trust size, name or type. Count, rename, look.

## Order
Content-Length → open `.part` → stream (count + hash) → check first bytes → rename → row in the database → job

## Limits
proxy · Content-Length · counted bytes · number of parts and fields · time · per user

## What trips people up
- nginx buffers the whole upload on its disk first (`proxy_request_buffering on`). Then your server sees it only at the end.
- An empty file field in a form sends a part with an empty name and 0 bytes.
- `filename` may contain a complete path, quotes, or nothing at all.
- Field order counts: if the file comes before the CSRF token, you do not know the token yet. Send it in a header.
- `rename` works only within the same file system, otherwise `EXDEV`.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
