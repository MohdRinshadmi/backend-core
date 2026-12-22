# Object Storage — Cheat Sheet

```ts
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Upload } from "@aws-sdk/lib-storage";
const s3 = new S3Client({ region: "eu-central-1" });       // credentials come from the environment

// small, only if new
await s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType: "image/webp", IfNoneMatch: "*", CacheControl: "public, max-age=31536000, immutable" }));

// a stream of unknown length
await new Upload({ client: s3, params: { Bucket, Key, Body: stream }, partSize: 10 * 1024 ** 2, queueSize: 4 }).done();

// private download, for 5 minutes
const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key, ResponseContentDisposition: 'attachment; filename="invoice.pdf"' }), { expiresIn: 300 });
```

```json
{ "Rules": [
  { "ID": "tmp", "Status": "Enabled", "Filter": { "Prefix": "tmp/" }, "Expiration": { "Days": 1 } },
  { "ID": "multipart", "Status": "Enabled", "Filter": {}, "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 3 } }
] }
```

| Want | Do |
|---|---|
| Cache for ever | New key per version + `immutable` |
| Recall access | Delete or move the object. A signature cannot be taken back |
| Find files of a user | Ask the database |
| Public pictures | Private bucket + CDN |
