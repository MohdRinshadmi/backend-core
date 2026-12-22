# Object Storage — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is object storage?
2. How does it differ from a file system?
3. What is a bucket, and what is a key?

## Intermediate

4. What is a presigned URL, and how does it work?
5. What consistency does S3 offer?
6. How do you keep database and storage in agreement?

## Advanced

7. How do you choose keys?
8. How do you deliver private files to many users efficiently?
9. How do you protect a bucket?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A service that stores whole objects under a key, reachable over HTTP, with practically unlimited space.

**2.** Flat names, no changing in the middle, higher latency, but any number of clients and no planning of size.

**3.** A bucket is a container with its own rules and rights. The key is the complete name of an object in it.

**4.** A URL with an HMAC over method, path, expiry and headers. The storage calculates it again. Whoever has the URL may do exactly this until it expires.

**5.** Strong consistency for reading, overwriting, deleting and listing. Per object atomic, and the last writer wins. No transactions.

**6.** A row with a status before the upload, confirmation afterwards, and a regular comparison. Rather a file without a row than the other way round.

**7.** Random IDs or hashes, with a prefix for tenant and purpose. No user names, and a new key for every version.

**8.** A CDN with signed URLs or cookies, and the bucket readable only by the CDN. My server only checks the rights and signs.

**9.** Block public access, minimal rights per service and prefix, encryption, versioning against deletion, access logs, and no long-lived keys.

</details>
