# Topic 01 — Uploads

> A file from a stranger: you know neither how large it is, nor what it is, nor whether it will ever arrive completely.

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

The **goods entrance of a removal firm**.

A lorry arrives with furniture. You do not pile up everything in the entrance hall and only then carry it into the store (**buffering**). You carry piece by piece, directly from the lorry to the shelf (**streaming**). Then the hall may be small, even for a large lorry.

Somebody stands at the door and counts. At 100 boxes it is over, whatever the delivery note says (**limit while reading**).

Each box gets *your own* number. "Put me in the boss's office" may be written on it, but nobody follows that (**random name**). And if the lorry drives off halfway through, you throw away what has come so far, rather than leaving half a wardrobe standing around (**cleaning up**).

## Three ways

| | File goes through | Suitable for |
|---|---|---|
| `multipart/form-data` to your server | your server | Small files together with form fields |
| Raw body: `PUT /files/42` with the bytes | your server | APIs, one file per request |
| **Directly to the object storage** | not your server | Everything large (Topic 03) |

How multipart is built is in Module 01, Topic 08. Here it is about receiving it properly.

## Streaming, not collecting

Many examples on the internet read the file into memory:

```ts
const chunks = [];
for await (const c of req) chunks.push(c);
const file = Buffer.concat(chunks);          // now everything exists twice
```

The script sends 80 MB to both variants:

| | Highest memory for buffers |
|---|---|
| Collected | 161 MB |
| Streamed | 31 MB, and it does not grow with the file |

Ten users at the same time with 80 MB each: 1.6 GB against a few hundred MB. The first is a crash.

```ts
await pipeline(part, limitAndHash, fs.createWriteStream(temporary, { flags: "wx" }));
```

`pipeline` takes care of backpressure: if the disk is slow, the browser is slowed down too (Module 07, Topic 04).

## The parser

A boundary such as `\r\n----X` can be **cut in two** by the end of a portion. A naive parser looks for it in each portion separately, works in every test, and one day destroys a file. So the parser in the script always holds back the last few bytes until it is clear what they are. It is tested with all portion sizes from 1 byte on.

In production use **busboy** (or `@fastify/multipart`, `multer`, which are built on such parsers):

```ts
const bb = busboy({ headers: req.headers, limits: { files: 1, fileSize: 5_000_000, fields: 20 } });
bb.on("file", (name, stream, info) => {
  stream.on("limit", () => abort(413));     // busboy only cuts off. Reporting it is your task
  …
});
```

Without the `limit` event, busboy stores a file that is **cut off** and looks successful.

## Limits

1. **`Content-Length`**, if present: refuse at once, before a single byte of the file is read. Cheap, but only a claim.
2. **Count while reading.** The length may be missing (chunked) or the limit may apply per file.
3. **Proxy**: `client_max_body_size` in nginx is 1 MB by default. If it answers 413, your application never sees the request.
4. **Per user**: storage space, uploads per hour, uploads at the same time.
5. **Time**: a client that sends 1 byte per second holds a connection for days. `server.requestTimeout` in Node is 5 minutes, which can be *too short* for honest users with slow lines. Another reason for Topic 03.

If you refuse in the middle, the client may see a broken connection instead of your 413. It is still sending while you have already closed. That cannot always be avoided, so check the size in the browser as well, for a friendly message.

## The type

The browser sends `Content-Type: image/png`, and the name ends in `.png`. Both are claims. Read the **first bytes** (Module 01, Topic 09), and only accept types from a list. Then store the type you have **detected**.

But the beginning proves little. For pictures, re-encoding is the real test (Topic 05). For Office and PDF files from strangers, a virus scanner such as ClamAV, in a job.

## Storing

```ts
const id = randomUUID();
const temporary = path.join(dir, `${id}.part`);
// … stream, count, hash …
await fs.rename(temporary, path.join(dir, id));    // visible only when complete
```

- **Own name.** The original goes to the database, only for display (path traversal: Module 08, Topic 09).
- **Temporary first, then rename.** Renaming within a file system is atomic. Nobody ever reads half a file.
- **Hash on the way**: costs no additional reading, and later proves that nothing is damaged. It also finds duplicates (Topic 02).
- **Clean up** on every error: limit, broken connection, full disk. The script loses the connection at 30 of 80 MB, and nothing is left behind.

After a crash of the process, `.part` files remain nevertheless. A daily job deletes those older than a day.

## Disk or storage?

Local disk works with **one** server. With two, every second request finds nothing, and in a container everything is gone after a deploy. So files belong in an **object storage** (Topic 02).

Not in the database, as a rule: backups grow, and each download occupies a connection. Small files (under about 100 kB) that must be in the same transaction are an acceptable exception.

## In production

- Answer quickly, and do the rest in a job: thumbnails, virus scan, text recognition (Module 09).
- Show the state: `uploaded → being checked → ready`.
- Send `X-Content-Type-Options: nosniff`, and deliver from a separate domain (Topic 04).
- Measure size, duration and the share of broken-off uploads.

## Common mistakes

- `express.json({ limit: "500mb" })` and files as Base64 in JSON: a third larger, and completely in memory.
- `multer` with memory storage for large files.
- Not listening to the `limit` event.
- Using `originalname` as file name.
- Deleting temporary files only in the case of success.

## Advantages and disadvantages

**Advantages**

- Memory stays small, whatever the size of the file.
- Limits take effect before damage is done.
- A normal form is enough for small files.

**Disadvantages**

- The bytes go through your server, and occupy it as long as the user's line takes.
- After a broken connection everything starts from the beginning.
- Parsing and cleaning up have many special cases.

## When to use it, and when not

**Use it when**

- Files up to some 10 MB, together with other form fields.
- You must look at the content before it is stored.

**Avoid it when**

- Large files, videos, or many at the same time. Then directly to the storage (Topic 03).

## Interview questions

**Why should you not read an upload into memory?** Memory then grows with the size of the file times the number of users. A few large ones at the same time are enough for a crash. With streams it stays constant.

**How do you enforce a maximum size?** Check `Content-Length` for a quick no, and count while reading, because it may be missing or wrong. In addition a limit at the proxy and per user.

## Exercises

1. Users upload 20 MB, up to 50 at the same time. How much memory does the collecting variant need?
2. busboy is set to `fileSize: 5_000_000`, and somebody sends 8 MB. What is stored, if you do nothing else?

<details><summary>Answers</summary>

1. 50 × 20 MB = 1 GB for the portions, and up to 2 GB while they are joined.
2. The first 5 MB, without an error. You must react to the `limit` event.
</details>

## Summary

Stream uploads from the request to the storage, and never collect them in memory. Check the announced length, and count nevertheless. Store under a name of your own, first temporarily, and rename when complete. Hash on the way, look at the first bytes, and clean up after each error. Do everything that takes long in a job. And send large files directly to the object storage.

## Quiz

1. Why does the parser hold back bytes at the end of a portion?
2. Why is `Content-Length` not enough as a limit?
3. Why store under a temporary name first?
4. What does busboy do when the limit is reached?
5. Why does a local disk fail with two servers?

<details><summary>Quiz answers</summary>

1. The beginning of a boundary could be there, and its rest in the next portion.
2. It may be missing or false.
3. So that nobody reads an incomplete file. Renaming is atomic.
4. It cuts off the file and reports `limit`. You have to turn that into an error.
5. The file is on only one of them.

</details>

## Runnable code

- [code/uploads.ts](code/uploads.ts): A streaming multipart parser tested with every possible portion size, memory with and without streaming, limits, and lost connections

---

← [Module index](../) · [Object Storage](../02-object-storage/) →
