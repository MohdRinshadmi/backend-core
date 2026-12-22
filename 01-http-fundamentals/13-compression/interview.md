# Compression — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. How does HTTP compression work?
2. Which content should not be compressed?
3. gzip or Brotli?

## Intermediate

4. Where should compression happen?
5. `Content-Encoding` or `Transfer-Encoding`?
6. Why is `Vary` needed?

## Advanced

7. What is a decompression bomb?
8. How does compression interact with ETags?
9. Why is compressing secrets risky, even over TLS?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The client lists encodings it supports, the server compresses the body and names the one used, and the client decompresses.

**2.** Formats that already are: JPEG, PNG, MP4, ZIP.

**3.** Brotli is smaller on text. Gzip is supported everywhere. Offer both.

**4.** In the CDN or reverse proxy for dynamic content, and at build time for static files. That keeps CPU free in the app.

**5.** The first describes the content end to end. The second only the framing on one connection.

**6.** So a cache keeps separate copies for clients with different support.

**7.** A tiny compressed input that expands enormously. Limit the decompressed size.

**8.** The bytes differ per encoding, so strong ETags must differ. Many servers add a suffix or switch to weak ETags.

**9.** TLS hides content, not length, and length reveals how well guesses match. This is the basis of CRIME and BREACH.

</details>
