# Topic 03 — Direct and Resumable Uploads

> Large files should not go through your server, and not start from the beginning after every tunnel.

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

**Moving house with a removal firm.**

You could have all the furniture brought to your office first and from there to the new flat. But why? You give the firm a **permit for the new flat** (**presigned URL**), and they drive there directly. Afterwards, you look whether everything is right (**checking afterwards**).

The piano does not go up the stairs in one piece. It is taken apart, and the parts go up in any order. At the end somebody screws them together with the parts list (**multipart**).

And if the lorry breaks down halfway, nobody brings back all the furniture. Somebody asks: "What has arrived already?" and continues from there (**resumable**).

## Why directly?

A video of 2 GB over a line of 10 Mbit/s takes almost half an hour. If it goes through your server, it occupies a connection for all that time, uses your bandwidth twice, and dies with every deploy.

```
1. Browser → your server:   "I want to upload a 2 GB video"
2. Your server:             checks rights, size, type, quota
                            creates a row "pending", signs a URL
3. Browser → storage:       PUT, the file itself
4. Browser → your server:   "finished"
5. Your server:             looks at the file, sets "ready", starts jobs
```

Your server sees two small requests and never the file.

## What can be signed?

**PUT** with a URL permits exactly one object. It is the simplest way, but S3 does not let you limit the size to a range.

**POST policy** can do more: a signed set of rules with a range for the size.

```ts
const { url, fields } = await createPresignedPost(s3, {
  Bucket, Key: `incoming/${id}`, Expires: 300,
  Conditions: [["content-length-range", 1, 5_000_000], ["eq", "$Content-Type", "image/png"]],
  Fields: { "Content-Type": "image/png" },
});
```

Not every S3-compatible provider offers it (Cloudflare R2 does not).

**Two traps of the AWS SDK v3 with PUT**, both checked against the library:

1. By default, it puts a checksum into the URL: that of an **empty** body, as it does not know the file. The upload then fails. Remedy: `new S3Client({ requestChecksumCalculation: "WHEN_REQUIRED" })`.
2. `ContentType` in the command is **not** signed. The browser could send something else. Remedy: `{ expiresIn: 300, signableHeaders: new Set(["content-type"]) }`.

And the bucket needs a **CORS rule** for your domain, with `PUT` and the headers you use. If you need the ETag in the browser (multipart), it has to be in `ExposeHeaders`.

## Checking afterwards

You have never seen the bytes. So until the check, the file is **not trustworthy**:

- Upload to `incoming/`, a prefix that is never delivered.
- On "finished", `HEAD`: is it there, and how large?
- Read the first bytes with `Range: bytes=0-4100`: is it the type?
- Only then copy or re-encode it to its final place and set `ready`.

From the script:

| | Answer |
|---|---|
| "Finished" before anything is uploaded | 409 |
| Somebody else's upload | 404 |
| A real picture | `ready`, also on the second request |
| HTML with the type `image/png` | `rejected`, deleted |
| 9 GB instead of 5 MB | `rejected`, deleted |

**"Finished" may never come.** The browser is closed, the train enters a tunnel. Two nets: events from the storage ("object created" → queue), and a job that removes `pending` rows after a day.

## In parts: multipart upload

From about 100 MB on, and always above 5 GB, S3 takes files in parts:

1. **Create**: returns an `UploadId`.
2. **Upload parts**: numbers 1 to 10,000, each at least 5 MiB (except the last), in any order, several at once. Every answer contains an ETag.
3. **Complete**: list of numbers and ETags. Only now does the object exist.

In the browser, your server signs a URL for each part. If one fails, only this one is repeated.

How much does that save? A file of 1 GB, with a connection that breaks every 500 MB on average:

| | Sent in total |
|---|---|
| In one piece | about 3,200 MB |
| Parts of 100 MB | 1,108 MB |
| Parts of 10 MB | 1,010 MB |

In one piece, you pay for every break with everything sent so far. And the larger the file, the less likely it is ever to arrive.

**Part size:** small enough for repeating, large enough for the limit of 10,000. For 500 GB that means at least 50 MB.

Cancelled uploads stay in the storage as **invisible parts, and cost money**. A lifecycle rule removes them (Topic 02).

## Continuing: tus

Multipart belongs to S3. **tus** is an open protocol with the same aim, over plain HTTP:

```http
POST  /files          Upload-Length: 4194304        → 201, Location: /files/7f3c
PATCH /files/7f3c     Upload-Offset: 0, bytes…      → breaks off
HEAD  /files/7f3c                                   → Upload-Offset: 1441792
PATCH /files/7f3c     Upload-Offset: 1441792, the rest → 204
```

The rule that makes it safe: **the server says how far it has got**, and an offset that does not fit is refused with 409. So neither a gap nor a double piece can arise. In the script, the connection breaks six times over 4 MB, and the content is the same at the end.

The IETF is working on a standard from this idea (*Resumable Uploads for HTTP*, still a draft at the end of 2026), with the interim response `104 Upload Resumption Supported`.

In the browser, `tus-js-client` or **Uppy** take care of this, and remember the upload even when the page is reloaded.

## Which one?

| Size | Way |
|---|---|
| Up to 10 MB | Form to your server, or presigned PUT |
| 10–100 MB | Presigned PUT or POST |
| From 100 MB, or mobile | Multipart or tus |

## In production

- Limit how many `pending` uploads a user may have, and count their announced size towards the quota.
- Short expiry for the URL (minutes). It must only be valid at the *start* of the transfer.
- Let the browser calculate a checksum and send it (`x-amz-checksum-sha256`). S3 then refuses damaged data.
- 3 to 6 parts at the same time are enough. More compete for the same line.

## Common mistakes

- Trusting "finished" and setting `ready` without looking.
- Letting the client choose the key. Then it overwrites other people's files.
- One URL with an expiry of 7 days "to be on the safe side".
- Forgetting the CORS rule of the bucket, and searching for the error in your own server.
- No rule for abandoned multipart uploads.

## Advantages and disadvantages

**Advantages**

- Your server carries no load, however large the files are.
- Broken connections cost seconds.
- Parts can be sent at the same time.

**Disadvantages**

- More steps and more states than a simple form.
- The check comes only after the upload.
- CORS, signatures and SDK have pitfalls.

## When to use it, and when not

**Use it when**

- Files from some 10 MB, or many users at the same time.
- Mobile devices with bad connections.

**Avoid it when**

- A small picture in a form. Topic 01 is simpler and good enough.
- The content must be checked before it is stored anywhere at all.

## Interview questions

**How do you let users upload 5 GB videos?** My server checks rights and quota, creates a pending row and signs URLs for the parts. The browser uploads directly to the storage, repeats single parts, and reports completion. Then the server checks size and type, and a job processes the video.

**What is dangerous about direct uploads?** The server does not see the content. So upload to a separate place, check afterwards, never let clients choose the key, limit the size, and clean up what is never finished.

## Exercises

1. A file of 80 GB in parts of 5 MiB. Does that work?
2. The URL for an upload expires after 5 minutes, and the upload takes 20. Does it break off?

<details><summary>Answers</summary>

1. No. That would be about 15,000 parts, and 10,000 are permitted. It takes at least 8 MiB per part.
2. No. The signature is checked at the beginning. Only a new attempt after the expiry fails. With multipart, the URLs for later parts are signed shortly before use.
</details>

## Summary

Large files go directly from the browser to the storage. Your server gives permission, and checks afterwards what has arrived. Until then it lies in a place that is never delivered. Parts or an offset make an upload resumable, and a break costs only a small piece. Never trust the message "finished", and clean up what never arrives.

## Quiz

1. Why does the file not go through your server?
2. How does a POST policy differ from a presigned PUT?
3. What happens to cancelled multipart uploads?
4. Who decides where a resumed upload continues?
5. Why does the check come after the upload?

<details><summary>Quiz answers</summary>

1. It would occupy connection, memory and bandwidth during the whole transfer.
2. It can sign rules, such as a range for the size.
3. The parts remain, invisible and at your expense, until somebody deletes them.
4. The server. It reports its offset.
5. The server has never seen the bytes. It can only look at the stored object.

</details>

## Runnable code

- [code/resumable.ts](code/resumable.ts): An upload that continues after broken connections, what parts save with a bad line, and how a server checks files it has never seen

---

← [Object Storage](../02-object-storage/) · [Downloads](../04-downloads/) →
