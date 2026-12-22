# Topic 08 — Content Types

> `Content-Type` tells the receiver how to turn bytes into meaning. Without it, the same bytes could be JSON, HTML or an image.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 11 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

Someone hands you a sealed jar of white powder. Is it sugar, salt or flour? The contents cannot tell you, but the **label** can.

Bytes are the powder. `Content-Type` is the label. `7b 22 61 22 3a 31 7d` is a JSON object if the label says JSON, and seven plain characters if it says text. Baking with the wrong assumption goes badly, which is why guessing is dangerous.

## The body formats a backend meets

| Content-Type | Looks like | Use for |
|---|---|---|
| `application/json` | `{"a":1}` | APIs |
| `application/x-www-form-urlencoded` | `a=1&b=two+words` | Plain HTML forms, OAuth token endpoints |
| `multipart/form-data; boundary=X` | Parts split by a boundary | Forms with files |
| `application/octet-stream` | Raw bytes | Unknown binary, direct upload |
| `text/plain; charset=utf-8` | Text | Text |
| `text/event-stream` | `data: …\n\n` | SSE (Module 03) |
| `application/x-ndjson` | One JSON object per line | Streaming many records |
| `application/problem+json` | Standard error object (RFC 9457) | API errors |

## How multipart works

```
POST /upload HTTP/1.1
Content-Type: multipart/form-data; boundary=----X

------X
Content-Disposition: form-data; name="title"

Holiday
------X
Content-Disposition: form-data; name="photo"; filename="a.jpg"
Content-Type: image/jpeg

<raw jpeg bytes>
------X--
```

Each part has its own headers. The receiver scans for the boundary, so a good parser streams large files instead of holding them in memory. URL-encoding the same file would turn most bytes into three (`%FF`).

## Code

```ts
import http from "node:http";

async function readJson(req: http.IncomingMessage, limit = 100_000): Promise<unknown> {
  const type = (req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") throw Object.assign(new Error("expected JSON"), { status: 415 });

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error("too large"), { status: 413 });
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }  // decode once, at the end
  catch { throw Object.assign(new Error("invalid JSON"), { status: 400 }); }
}
```

Why not `body += chunk`? A multi-byte character can be split across two chunks and would become `�`. Join the buffers first, or call `req.setEncoding("utf8")`.

## In production

- Accept only the types you support and answer `415` otherwise. This is also a small CSRF defence: a plain HTML form cannot send `application/json`.
- JSON numbers lose precision above 2^53 in JavaScript. Send large IDs and money as strings, or money as integer minor units.
- JSON has no date type. Use ISO 8601 in UTC: `2026-01-31T09:30:00Z`.

## Common mistakes

- Setting `Content-Type: multipart/form-data` by hand with `fetch` and `FormData`. The boundary goes missing. Let `fetch` set it.
- Parsing bodies without a size limit.
- Trusting the part's declared type. Check the file's actual first bytes (Module 10).

## Advantages and disadvantages

**Advantages**

- One URL can serve or accept several formats.
- The receiver knows the parser to use before reading the body.

**Disadvantages**

- It is only a claim. The sender may be wrong or lying.
- Supporting many formats multiplies parsing code and attack surface.

## When to use it, and when not

**Use it when**

- Always set it when there is a body.
- JSON for APIs, multipart for forms with files, NDJSON for long streams.

**Avoid it when**

- Leave it out when there is no body (204, 304, most GET requests).
- Do not support XML or other formats "just in case".

## Interview questions

**Why is `multipart/form-data` needed when forms already had urlencoding?** Urlencoding inflates binary data and gives no per-field metadata such as filename and type.

**What is NDJSON good for?** Each line parses independently, so producer and consumer can stream with constant memory.

## Exercises

1. Send the same two fields with `curl -d`, `curl -F` and `curl --json`. Compare the raw bodies.
2. An endpoint returns 10 million rows as one JSON array and crashes. Fix it without adding memory.

<details><summary>Answers</summary>

1. Urlencoded, multipart, JSON.
2. Stream NDJSON from a database cursor, or paginate (Module 03).
</details>

## Summary

`Content-Type` says how to turn bytes into meaning. JSON is the default for APIs, urlencoded for simple forms, multipart for files. Accept only what you support, limit the size, gather all the bytes before decoding, and never assume the declared type is true.

## Quiz

1. Which type does a plain HTML form send by default?
2. What separates parts in multipart?
3. Which status means "I cannot read that format"?
4. Which type suits raw binary of unknown format?
5. Why not set the multipart header by hand with FormData?

<details><summary>Quiz answers</summary>

1. `application/x-www-form-urlencoded`.
2. The boundary string given in the header.
3. 415.
4. `application/octet-stream`.
5. The boundary would be missing.

</details>

## Runnable code

- [code/body-parser.ts](code/body-parser.ts): Parses JSON, urlencoded and multipart by hand, with the correct 400, 413 and 415 answers

---

← [Response Headers](../07-response-headers/) · [MIME Types](../09-mime-types/) →
