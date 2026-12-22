# Direct and Resumable Uploads — Cheat Sheet

```ts
// the server: give permission
const s3 = new S3Client({ region, requestChecksumCalculation: "WHEN_REQUIRED" });   // otherwise the checksum of an empty body
const id = randomUUID(), key = `incoming/${user.id}/${id}`;
await db.insertUpload({ id, key, userId: user.id, announced: size, state: "pending" });
const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket, Key: key, ContentType: type }),
  { expiresIn: 300, signableHeaders: new Set(["content-type"]) });                  // otherwise the type is not signed

// the browser
await fetch(url, { method: "PUT", headers: { "Content-Type": type }, body: file });
await fetch(`/uploads/${id}/finish`, { method: "POST" });

// the server: check
const head = await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
const first = await s3.send(new GetObjectCommand({ Bucket, Key: key, Range: "bytes=0-4100", IfMatch: head.ETag }));
const real = await fileTypeFromBuffer(await first.Body!.transformToByteArray());
```

```json
[{ "AllowedOrigins": ["https://app.example.com"], "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "ExposeHeaders": ["ETag"], "MaxAgeSeconds": 3000 }]
```

| Part size | Largest file with 10,000 parts |
|---|---|
| 5 MiB | 49 GiB |
| 16 MiB | 156 GiB |
| 100 MiB | 977 GiB |
