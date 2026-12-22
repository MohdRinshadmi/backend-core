# Compression — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Find repetition, replace it with short references. No repetition, no gain.

## Negotiation
```
Accept-Encoding: br, gzip   →   Content-Encoding: br  +  Vary: Accept-Encoding
```

## Static or dynamic
- **Static**: compress once at build time, level 11, and serve `app.js.br`.
- **Dynamic**: compress per response at a fast level, or let the CDN do it.

## Encoding versus transfer
- `Content-Encoding`: how the content is stored. Survives proxies and caches.
- `Transfer-Encoding: chunked`: how one hop frames it. Not compression.

## What trips people up
- Compress first, then encrypt. Encrypted data does not compress.
- `fetch` and browsers decompress silently. curl needs `--compressed`.
- A strong ETag must differ between encodings.
- `zlib.*Sync` blocks the event loop.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
