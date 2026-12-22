# Dangerous Input — Cheat Sheet

```ts
// path
function inside(root: string, name: string) {
  const p = path.resolve(root, name), rel = path.relative(root, p);
  if (name.includes("\0") || rel === "" || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) throw new BadRequest();
  return p;
}

// keys from outside
const counts = new Map<string, number>();

// unpack with a limit
zlib.gunzipSync(data, { maxOutputLength: 10_000_000 });

// body with a limit
let size = 0;
for await (const chunk of req) if ((size += chunk.length) > 100_000) { res.writeHead(413, { Connection: "close" }).end(); return; }
```

| Dangerous | Better |
|---|---|
| `(a+)+` | `a+` |
| `(\w+\s?)*` | `\w+(?:\s\w+)*\s?` |
| `(.*),(.*),(.*)` | `split(",")` |
| `^\s+\|\s+$` on long texts | `trim()` |

```bash
node --disable-proto=delete server.js      # second layer against pollution
```
