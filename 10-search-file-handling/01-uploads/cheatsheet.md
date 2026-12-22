# Uploads — Cheat Sheet

```ts
import busboy from "busboy";

const bb = busboy({ headers: req.headers, limits: { files: 1, fileSize: 5_000_000, fields: 20 } });
bb.on("file", async (field, stream, { filename }) => {
  const id = randomUUID(), temporary = path.join(dir, `${id}.part`), hash = createHash("sha256");
  let cutOff = false;
  stream.on("limit", () => { cutOff = true; });
  try {
    await pipeline(stream, async function* (src) { for await (const c of src) { hash.update(c); yield c; } }, fs.createWriteStream(temporary, { flags: "wx" }));
    if (cutOff) throw new TooLarge();
    await fs.promises.rename(temporary, path.join(dir, id));
  } catch (e) { await fs.promises.rm(temporary, { force: true }); fail(e); }
});
req.pipe(bb);
```

```nginx
client_max_body_size 10m;        # default: 1m
client_body_timeout 30s;
proxy_request_buffering off;     # pass on at once
```

| Answer | When |
|---|---|
| 201 | stored |
| 400 | empty, broken, part missing |
| 413 | too large |
| 415 | type not allowed |
| 507 or 403 | the user's storage space is used up |
