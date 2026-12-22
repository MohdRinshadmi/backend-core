# Object Storage — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The method is part of what is signed. With GET, a different signature results.

**2.** Both sides know the secret key. Your server calculates the HMAC, and S3 calculates it again on arrival.

**3.** A thousand requests for listing and a thousand for deleting (1,000 per request each). Better: a lifecycle rule on the prefix.

## B. Build

**4.** Compare the ETag of the stored object with the header, and answer 412 if they differ. Two editors who have read the same version: the second gets 412 instead of silently overwriting.

**5.** Sort, start after the token (the last key), cut off after 1,000, and return the last key as the next token.

**6.** Go through both sorted lists in parallel, like a zip. Ignore everything younger than a day, as it may be in progress.

**7.** `host` is `localhost:9000`, and MinIO puts the bucket in the path: so `key` is `bucket/name`. Region `us-east-1`.

## C. Reason

**8.** Another user may have uploaded the same content. Count references in the database, and delete only when nobody is left.

**9.** Outgoing traffic and number of requests. Is the CDN missing or not caching? Are there old versions or unfinished multipart uploads? A breakdown by prefix helps (S3 Storage Lens).

**10.** Everybody who has the link can load the file until it expires. Short expiry, and for sensitive things a link to your own page with a login, which signs only there.
