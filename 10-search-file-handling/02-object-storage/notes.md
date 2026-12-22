# Object Storage — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Key → whole object, over HTTP. The database knows the meaning.

## Guarantees
strong consistency · atomic per object · the last writer wins · conditional writes · no transactions

## Limits of S3
one PUT: 5 GB · multipart: 5 MiB–5 GiB per part, at most 10,000 parts, about 50 TB per object · listing: 1,000 per page · presigned: 7 days

## Order
create: row pending → file → ready · delete: mark row → file → row gone

## Presigned URL
check rights → sign → short expiry. Not recallable, not for logs.

## What trips people up
- The ETag is the MD5 only for simple uploads without certain encryption. With multipart it is something else. Use your own hash, or the checksums of S3.
- Without the right to list, S3 answers 403 instead of 404 for missing objects.
- The browser needs a CORS rule on the **bucket** for uploads from JavaScript.
- A presigned URL works for everybody, not only for the user for whom you made it.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
