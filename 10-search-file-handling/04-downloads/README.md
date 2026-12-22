# Topic 04 — Downloads

> Sending a file is one line of code. Continuing it, seeking in it and naming it properly are a few more.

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

A **lending library that sends copies**.

You order a book of 800 pages. After page 300 the post goes on strike. You do not order the whole book again, but write: "Please from page 301" (**range**).

But careful: if a new edition has come out in the meantime, pages 301 to 800 do not fit the first 300. So you write: "From page 301, **if it is still the edition of 2026**. Otherwise all of it, please" (**If-Range**).

And if somebody asks for "only pages 120 to 135", they get those, without anybody copying the rest (**seeking in a video**).

## Who sends?

| | Good for |
|---|---|
| **CDN or storage**, with a signed URL | The normal case. Your server only checks the rights |
| **The proxy**: your server answers with `X-Accel-Redirect` (nginx), and nginx sends the file | Files on your own disk |
| **Your server itself**, as a stream | Content that is created on the fly: exports, ZIPs |

The first two can already do ranges, caching and speed. You do not need to write them yourself. Nevertheless you should know what happens.

## Ranges

```http
GET /film HTTP/1.1
Range: bytes=4000000-4000999

HTTP/1.1 206 Partial Content
Content-Range: bytes 4000000-4000999/8000000
Content-Length: 1000
Accept-Ranges: bytes
```

Both ends **are included**: `0-99` is 100 bytes.

| Request | Meaning |
|---|---|
| `bytes=900-` | From 900 to the end |
| `bytes=-100` | The *last* 100 bytes |
| `bytes=990-5000` of 1,000 | Up to the end, so 10 bytes |
| `bytes=1000-` of 1,000 | **416**, with `Content-Range: bytes */1000` |
| Not understood | The whole file with 200. That is allowed |

Browsers need this for `<video>`: without ranges, nobody can jump to the middle, and Safari does not even play the video.

## Continuing without mixing

The connection breaks after 3 of 8 MB. The client asks for the rest, **with the ETag** of what it has:

```http
Range: bytes=3000000-
If-Range: "a1b2c3"
```

- Same file: `206` with the rest.
- Changed: `200` with everything from the start.

Without `If-Range`, the client would join the beginning of the old and the end of the new file. The result has the right length and is broken. In the script, the file is replaced during the download, and the client gets the complete new one.

For a file of 8 MB that breaks every 3 MB, the script needs 3 requests and transfers 8.0 MB in total.

This requires an ETag that **reliably** changes with the content: a hash, or size and time of change. And no compression on the fly, as offsets in the compressed stream are something else.

## File name

```http
Content-Disposition: attachment; filename="Rechnung fur Zoe.pdf"; filename*=UTF-8''Rechnung%20f%C3%BCr%20Zo%C3%AB.pdf
```

`attachment` downloads, and `inline` displays. `filename*` is the real name in UTF-8, and `filename` the simple version for old programs.

The name comes from a user. A quote or a line break in it could add a second name or a whole header. So remove control characters, quotes and slashes, or use the package `content-disposition`.

## Displaying files from strangers

An HTML or SVG file from a user that is displayed on *your* domain runs JavaScript with the rights of your users (Module 08, Topic 03).

1. Deliver from a **separate domain** such as `usercontent.example.net`.
2. `Content-Disposition: attachment` for everything that is not on a short list (pictures, PDF).
3. The type **you** detected, and `X-Content-Type-Options: nosniff`.
4. `Content-Security-Policy: sandbox` as an additional net.

## Creating it on the fly

An export of 200,000 rows should neither lie in memory nor begin only after a minute:

```ts
res.writeHead(200, { "content-type": "text/csv; charset=utf-8", "content-disposition": disposition("customers.csv") });
await pipeline(Readable.from(rows()), res);       // rows() reads from a database cursor
```

`pipeline` slows down the query if the receiver is slow. In the script, never more than 198 rows wait in memory, with a slow receiver.

The catch: **the status 200 has already been sent.** If the database fails at row 150,000, you can only break off the connection (`res.destroy()`). Then the browser at least reports a failed download. If you finish neatly, the user gets a file that looks complete and is not.

So from a certain size on, create it in a **job**, put it in the storage, and send a link. Then it can also be resumed (Module 09, Topic 05).

**ZIP** works as a stream as well (`archiver`, `yazl`): one file after another, without storing the archive. Pictures and PDFs are already compressed, so use `store` rather than compressing again.

## CSV has two traps

**Quoting.** Commas, quotes and line breaks in a value need quotes around it, and quotes are doubled. `join(",")` is not enough.

**Formulas.** If a customer is called `=HYPERLINK("http://evil.example","click")`, Excel calculates it on the computer of your accounting department. Put an apostrophe in front of text starting with `=`, `+`, `-`, `@`, tab or line break. But not in front of real numbers: `-5` stays `-5`.

For Excel, also put a BOM (`﻿`) at the beginning, or umlauts are broken. In some countries it expects `;` instead of `,`.

## In production

- Check the rights at **every** download. An unguessable name is not an access control.
- Private files: `Cache-Control: private, no-store`, otherwise the CDN delivers them to the next person.
- Set `Content-Length` whenever you know it. Without it there is no progress bar.
- Use `HEAD` requests with the same headers, and without a body.
- Record who loaded what, for sensitive data.

## Common mistakes

- `res.end(await fs.readFile(file))`: the whole file in memory, per user.
- `file.pipe(res)` without handling errors. If the user aborts, the file stays open.
- Answering a range request with 206 and the wrong `Content-Range`.
- The name from the user directly in the header.
- Compressing videos and ZIPs with gzip again.

## Advantages and disadvantages

**Advantages**

- Broken downloads continue instead of starting again.
- Videos can be played from any place.
- Exports of any size need hardly any memory.

**Disadvantages**

- Ranges and conditions have many special cases. Leave them to the CDN if possible.
- With streams, errors can no longer be reported by status.

## When to use it, and when not

**Use it when**

- Stream it yourself if the content is created at that moment.
- Ranges: everything above a few MB, and all media.

**Avoid it when**

- Finished files through your own application server.
- Exports that take minutes. Better as a job with a link.

## Interview questions

**How does a download continue after a break?** The client asks with `Range` from the byte it needs, and with `If-Range` and the ETag. If the file is unchanged, the server sends 206 with the rest, otherwise 200 with everything.

**How do you export a million rows as CSV?** With a database cursor, as a stream with backpressure, with correct quoting and protection against formulas. If it takes long, as a job that puts the file in the storage.

## Exercises

1. A file has 500 bytes. What does `Range: bytes=-600` return?
2. An export fails in the middle. Why not simply call `res.end()`?

<details><summary>Answers</summary>

1. All 500 bytes, as 206 with `Content-Range: bytes 0-499/500`.
2. The browser would consider the file complete. Break off the connection, so that it notices the error.
</details>

## Summary

Leave finished files to CDN and storage, and only check the rights yourself. Ranges allow continuing and seeking, and If-Range prevents mixing two versions. Clean up file names, and deliver files from strangers from a separate domain. Stream content created on the fly with pipeline, and break off the connection on errors. In CSV, quote correctly and take care of formulas.

## Quiz

1. What does 206 mean?
2. What is `If-Range` for?
3. What is the difference between `attachment` and `inline`?
4. How do you report an error in the middle of a stream?
5. Why is `=1+1` in a CSV file a problem?

<details><summary>Quiz answers</summary>

1. The answer contains only the requested part.
2. The rest is sent only if the file is still the same. Otherwise everything comes anew.
3. Download against display in the browser.
4. Break off the connection. The status has already been sent.
5. Spreadsheets evaluate it as a formula, and that can call addresses or reveal data.

</details>

## Runnable code

- [code/downloads.ts](code/downloads.ts): Ranges, a download that continues after broken connections, a file that changes in between, safe file names and a CSV export as a stream

---

← [Direct and Resumable Uploads](../03-direct-and-resumable-uploads/) · [Image Processing](../05-image-processing/) →
