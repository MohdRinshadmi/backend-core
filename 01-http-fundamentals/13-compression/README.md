# Topic 13 — Compression

> Trade a little CPU for far fewer bytes. Text is repetitive, so JSON, HTML and JS commonly shrink by 70–90%.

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

Writing to a friend about "the International Conference on Machine Learning", you write it once, add "(from now on: **ICML**)", and use the short form. The message is the same on less paper.

Compressors do this with every repeated string. A novel full of repeated phrases shrinks a lot. A list of random phone numbers does not. And a letter that is already all abbreviations, like a JPEG or a ZIP, cannot be shortened again.

## How it works

```
→ Accept-Encoding: br, gzip, zstd        "I can decode these"
← Content-Encoding: br                   "I used this one"
← Vary: Accept-Encoding                  "caches: keep separate copies"
```

Gzip, Brotli and Zstandard all do two things: replace repeated strings with short back-references, then give frequent symbols shorter codes.

| Algorithm | Ratio on text | Speed | Best for |
|---|---|---|---|
| gzip | good | fast | The universal fallback |
| br (Brotli) | better | slow at high levels | Static files compressed at build time |
| zstd | similar to br | very fast | Dynamic responses, internal traffic |

Browsers advertise `br` only over HTTPS. Check the client list before relying on `zstd`.

## What to compress

**Yes:** HTML, CSS, JS, JSON, SVG, XML, plain text.
**No:** JPEG, PNG, WebP, MP4, ZIP, WOFF2. They are already compressed, so you spend CPU to gain nothing.
**No:** bodies under about 1 KB. They fit in one packet anyway and the overhead can make them larger.

## `Content-Encoding` versus `Transfer-Encoding`

`Content-Encoding` is a property of the stored representation, end to end. `Transfer-Encoding: chunked` is only about framing one hop. `Content-Length` counts the **compressed** bytes.

## In production

- Compress in one place, usually the proxy or CDN, so Node's CPU is free for application work.
- Precompress static assets at maximum level during the build. Use low to middle levels (gzip 4–6, Brotli 4–5) for dynamic responses.
- Streaming responses such as SSE need a flush after each message, or the compressor holds data back.
- Compressing changes the bytes, so a strong ETag must differ per encoding.

## Security

- **BREACH.** If a response contains both a secret and attacker-controlled text, and is compressed, the attacker can guess the secret by watching the size shrink. Mask CSRF tokens per response, and avoid reflecting input next to secrets.
- **Decompression bombs.** A few kilobytes can expand to gigabytes. When you accept compressed *requests*, cap the **decompressed** size: `zlib.gunzipSync(buf, { maxOutputLength: 1_000_000 })`.

## Common mistakes

- Forgetting `Vary: Accept-Encoding` behind a shared cache.
- Compressing twice, in the app and the proxy.
- `gzipSync` in a request handler, which blocks the event loop. Use streams or the async API.

## Advantages and disadvantages

**Advantages**

- 70–90% fewer bytes for text, which helps most on slow mobile networks.
- Lower bandwidth bills.
- One line of proxy configuration.

**Disadvantages**

- Uses CPU for each response unless the result is cached.
- Can delay streaming if the compressor holds data back.
- Mixing secrets and user input in compressed responses allows the BREACH attack.

## When to use it, and when not

**Use it when**

- Text responses over about 1 KB: HTML, CSS, JS, JSON, SVG.

**Avoid it when**

- Images, video, archives and fonts in WOFF2.
- Very small responses.
- Fast internal networks where CPU is scarcer than bandwidth. Measure.

## Interview questions

**When does compression make things slower?** On a fast internal network with small payloads or high levels, where CPU time exceeds the transfer time saved.

**Why does minified JS still compress well?** Minifying removes whitespace; repeated identifiers and patterns remain.

## Exercises

1. Run the script and explain the result for random bytes.
2. A response has `Content-Encoding: gzip` and an image type. What do you fix?

<details><summary>Answers</summary>

1. Random data has no repetition, so the output is slightly larger than the input. Encrypted data behaves the same way, so compress before encrypting.
2. Restrict the compressor to text types.
</details>

## Summary

The client lists what it can decode in `Accept-Encoding`; the server compresses and labels the result with `Content-Encoding`, plus `Vary: Accept-Encoding`. Use Brotli at a high level for static files built in advance, and fast levels for dynamic responses. Never compress data that is already compressed.

## Quiz

1. Which request header lists supported compressions?
2. Which response header names the one used?
3. Why is compressing a JPEG pointless?
4. Which header must caches see?
5. Does `Content-Length` count the compressed or the original bytes?

<details><summary>Quiz answers</summary>

1. `Accept-Encoding`.
2. `Content-Encoding`.
3. It is already compressed.
4. `Vary: Accept-Encoding`.
5. The compressed bytes.

</details>

## Runnable code

- [code/compression.ts](code/compression.ts): Compares gzip and Brotli on JSON and random data, serves negotiated responses, and stops a decompression bomb

---

← [Keep-Alive](../12-keep-alive/) · [Caching Headers](../14-caching-headers/) →
