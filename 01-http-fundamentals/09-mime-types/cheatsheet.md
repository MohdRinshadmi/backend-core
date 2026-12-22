# MIME Types — Cheat Sheet

```
text/html  text/css  text/javascript  text/plain  text/csv  text/event-stream
application/json  application/pdf  application/zip  application/wasm
application/octet-stream  application/x-www-form-urlencoded  application/problem+json
image/png  image/jpeg  image/webp  image/avif  image/svg+xml
audio/mpeg  video/mp4  font/woff2  multipart/form-data
```

```bash
file --mime-type photo.jpg          # detect from content (Linux, macOS, Git Bash)
xxd photo.jpg | head -1             # look at the first bytes
curl -sI URL | grep -i content-type
```

```ts
const type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
res.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
```
