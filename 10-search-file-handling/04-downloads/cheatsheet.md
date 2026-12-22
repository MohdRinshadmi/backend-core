# Downloads — Cheat Sheet

```ts
// hand over to nginx: only the rights are checked here
res.writeHead(200, { "x-accel-redirect": `/protected/${file.key}`, "content-type": file.type, "content-disposition": disposition(file.name) }).end();

// a presigned link with a file name
await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key, ResponseContentDisposition: disposition(file.name) }), { expiresIn: 300 });
res.writeHead(302, { location: url, "cache-control": "no-store" }).end();

// an export as a stream
res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "content-disposition": disposition("customers.csv") });
try { await pipeline(Readable.from(rows()), res); } catch (e) { log.error(e); res.destroy(); }
```

```nginx
location /protected/ { internal; alias /srv/files/; }    # only reachable through X-Accel-Redirect
```

```bash
curl -r 0-99 -o part URL          # the first 100 bytes
curl -C - -O URL                  # continue a broken download
curl -I URL | grep -i accept-ranges
```

| Status | Meaning |
|---|---|
| 200 | Everything, also if the range was ignored |
| 206 | Part |
| 304 | Unchanged, use your copy |
| 416 | The range lies behind the end |
