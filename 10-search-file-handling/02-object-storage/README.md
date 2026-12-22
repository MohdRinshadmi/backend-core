# Topic 02 — Object Storage

> A huge map from key to bytes, reachable over HTTP. It is not a file system, and that is its strength.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

A **cloakroom with a million hooks**.

You hand in a coat and get a number. With the number you get back exactly this coat (**key → object**). There are no rooms and no shelves, only numbers (**no folders**).

You cannot sew a button on a coat that is hanging there. You take it home, and hand in the changed one under the same number (**objects are replaced as a whole**).

If a friend is to collect the coat, you give them a slip: "May collect number 4711, today until 6 p.m.", with your signature (**presigned URL**). If they change the number on the slip, the signature no longer fits.

## The idea

```
PUT    /bucket/users/7/avatar.png     store
GET    /bucket/users/7/avatar.png     fetch
HEAD   …                              only the information about it
DELETE …
GET    /bucket?list-type=2&prefix=…   list
```

Amazon **S3** defined this interface, and nearly everybody speaks it: Cloudflare R2, MinIO, Backblaze B2, Hetzner, Google (with its own interface as well). So the same code works in many places.

| | Block storage (disk) | File system (NFS) | **Object storage** |
|---|---|---|---|
| Access | One server | Several servers | Anybody over HTTP |
| Changing | Single bytes | Single bytes | Only whole objects |
| Size | Fixed, has to be planned | Planned | Practically unlimited |
| Latency | below 1 ms | some ms | 10–100 ms |
| Good for | Databases | Old software | Pictures, videos, backups, logs, exports |

Costs arise from stored GB, requests, and, with many providers above all, **outgoing traffic**. A CDN in front saves the most (Module 05, Topic 07).

## No folders

`invoices/2027/01/b.pdf` is *one* name. The `/` is an ordinary character. A folder view comes from `prefix` and `delimiter` when listing:

```
list "invoices/" with "/": folders invoices/2026/, invoices/2027/   objects invoices/index.json
```

Consequences:

- "Renaming a folder" means copying and deleting each single object.
- Listing costs a request per 1,000 objects. **Don't use the storage as a database.** Which files a user has belongs in a table.

## Choosing keys

```
uploads/{tenant}/{uuid}          for things that belong to somebody
blobs/{sha256}                   content-addressed: same content, same key
images/{id}/v3/w800.webp         derived, with a version
```

- No names from users, nor anything secret: keys appear in URLs and logs.
- **Never replace, use a new key instead.** Then CDN and browser may cache for ever (`immutable`), and there is never a moment at which old and new mix.
- With a hash as key, the same file exists only once. In the script, three uploads become two objects. Deleting then needs care: somebody else may still use it.

## What S3 guarantees

- **Strong consistency**: after a successful PUT, every GET and every listing sees the new state. (Until the end of 2020 it was different. Old articles still warn about it.)
- **Atomic per object**: you see the old or the new one, never a mixture. With two writers at the same time, the last one wins.
- **Conditional writes**: `If-None-Match: *` writes only if the key does not exist yet, and otherwise answers 412. `If-Match: <etag>` replaces only what you have read.
- No transactions over several objects.

## Database and storage

Two systems, so the well-known problem: what if one succeeds and the other does not?

**Order when creating:** first a row `pending`, then the file, then `ready`. If the process dies, there is a row that can be found and cleaned up. **When deleting:** first mark the row, then a job deletes the file, then the row goes.

The rule behind it: rather a file without a row (costs a few cents) than a row without a file (an error for the user).

The database stores the **key**, not the complete URL. Bucket and domain change more often than you think.

## Presigned URLs

The bucket is private. How does the browser get at the file, without all bytes going through your server? Your server signs a URL that permits **exactly one thing for a short time**:

```ts
const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: file.key }), { expiresIn: 300 });
```

That is pure calculation, without a request to S3. Method, host, path, expiry and selected headers go into an HMAC with your secret key. From the script:

```
PUT as signed              200
PUT, other type            403 SignatureDoesNotMatch
PUT, other key             403 SignatureDoesNotMatch
GET with the PUT link      403 SignatureDoesNotMatch
longer expiry written in   403 SignatureDoesNotMatch
after 301 of 300 s         403 Request has expired
```

Keep in mind:

- Whoever has the URL has access. It belongs neither in logs nor in public caches. It cannot be recalled individually.
- **Check the rights first, then sign.** The signature says nothing about whether this user may see the file.
- At most 7 days. If it was signed with temporary credentials (the normal case in the cloud), it ends with them, perhaps after an hour.
- A download that is already running continues after the expiry. A *restart* fails.

For many files at once, such as a video in 600 pieces, signed **cookies** of the CDN are more practical.

## In production

- **Block public access** for the whole account. Nearly all the well-known data leaks from S3 were public buckets. Public things are delivered by the CDN, which alone may read the bucket.
- **Lifecycle rules**: delete `tmp/` after a day, move old logs to a cheaper class, delete unfinished multipart uploads after a few days. They are invisible and cost money.
- **Versioning** against accidental deletion. Without a rule for old versions, the bill grows for ever.
- A bucket per environment, and for each service only the rights it needs, on its prefix.
- Test locally with MinIO or LocalStack, not with a mock of the SDK.

## Common mistakes

- Access keys in the front end.
- Storing presigned URLs in the database. Tomorrow they have expired.
- `ListObjects` in a request, to find out what a user has.
- Passing all downloads through your own server, "because of the rights".
- Assuming that a successful `PUT` means that the content is what you expect.

## Advantages and disadvantages

**Advantages**

- Practically unlimited, very durable, and no server to look after.
- Every client can talk to it directly.
- Cheap for large amounts of data.

**Disadvantages**

- Higher latency than a disk, and changes only as a whole.
- Outgoing traffic can become expensive.
- No transaction together with your database.

## When to use it, and when not

**Use it when**

- Everything that users upload, backups, exports, static files, logs.

**Avoid it when**

- Files that change constantly in small pieces, such as a database.
- Millions of tiny objects of a few bytes. Collect them, or use a database.

## Interview questions

**How do you give a user access to a private file?** My server checks the rights and signs a URL that permits reading this one object for a few minutes. The browser then loads directly from the storage.

**Are there folders in S3?** No. Keys are flat strings. Listing with prefix and delimiter only makes it look that way, so renaming a folder means copying everything.

## Exercises

1. A user loads their avatar, always under `users/7/avatar.png`. After a change, the old one appears for hours. Why, and what would be better?
2. You store `https://bucket.s3…&X-Amz-Expires=3600…` in the database. What happens tomorrow?

<details><summary>Answers</summary>

1. The CDN and the browser have cached the old one. A new key per upload, such as `users/7/avatar/<uuid>.png`, and the key in the database.
2. The link has expired. Store the key, and sign on each request.
</details>

## Summary

Object storage stores whole objects under flat keys, reachable over HTTP and practically without limits. Choose keys without names from users, and use a new key instead of replacing. The database knows which files there are. Rather leave a file without a row than a row without a file. Keep buckets private, check the rights, and give out presigned URLs that permit one thing for a short time.

## Quiz

1. What does "folder" mean in S3?
2. What does `If-None-Match: *` do on a PUT?
3. What goes into the signature of a presigned URL?
4. Why a new key instead of replacing?
5. What belongs in the database: key or URL?

<details><summary>Quiz answers</summary>

1. Only a common beginning of keys, made visible by prefix and delimiter.
2. It writes only if there is no such object yet.
3. Method, host, path, time, expiry and chosen headers.
4. Caches can keep it for ever, and nobody sees a mixture of old and new.
5. The key.

</details>

## Runnable code

- [code/object-store.ts](code/object-store.ts): A small S3 with prefixes, conditional writes and presigned URLs whose signature matches the example in the AWS documentation

---

← [Uploads](../01-uploads/) · [Direct and Resumable Uploads](../03-direct-and-resumable-uploads/) →
