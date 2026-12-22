# Compression — Cheat Sheet

| Algorithm | Token | Level for static | Level for dynamic |
|---|---|---|---|
| gzip | `gzip` | 9 | 4–6 |
| Brotli | `br` | 11 | 4–5 |
| Zstandard | `zstd` | 19 | 3 |

```bash
curl -s -H 'Accept-Encoding: gzip' -o /dev/null -w '%{size_download}\n' URL
curl --compressed URL                      # ask for it, then decode
```

```nginx
gzip on; gzip_vary on; gzip_min_length 1024; gzip_comp_level 5;
gzip_types application/json text/css text/javascript image/svg+xml;   # text/html is always included
```

```ts
import zlib from "node:zlib";
import { pipeline } from "node:stream/promises";
await pipeline(source, zlib.createGzip({ level: 5 }), res);
zlib.gunzip(buf, { maxOutputLength: 1_000_000 }, cb);     // protection against bombs
```
