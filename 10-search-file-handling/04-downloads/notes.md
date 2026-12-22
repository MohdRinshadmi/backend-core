# Downloads — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Send pieces on request, but only if they still belong to the same file.

## Headers
`Range` · `If-Range` → `206` + `Content-Range: bytes a-b/size` · `Accept-Ranges: bytes` · `416`
a and b are both included: length = b − a + 1

## Files from strangers
separate domain · detected type · nosniff · attachment · CSP sandbox

## CSV
quote `" , \r \n` · double the quotes · apostrophe in front of `= + - @` in text · BOM for Excel

## What trips people up
- `ETag` with `W/` (weak) is not permitted for `If-Range`.
- A CDN may fetch the whole file although the client asked for 100 bytes.
- `Content-Length` together with gzip on the fly: wrong length, broken answer.
- In a cross-origin request, JavaScript cannot see `Content-Disposition` unless it is in `Access-Control-Expose-Headers`.
- `<a download>` is ignored by browsers for other domains. The header counts.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
