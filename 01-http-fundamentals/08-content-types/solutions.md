# Content Types — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** `a=1&b=2`; parts separated by boundaries, each with `Content-Disposition`; and `{"a":"1","b":"2"}`. Multipart is the largest for small text.

**2.** `fish & chips`. `+` is a space and `%26` is `&`.

**3.** `9007199254740992`. The number exceeds the safe integer range. Send it as a string.

## B. Build

**4.** 415, since the parser map has no entry for it.

**5.** `"text/plain": (b) => b.toString("utf8")` in the `parsers` map.

**6.** Choose the limit from the media type before reading: `const limit = type === "multipart/form-data" ? 10_000_000 : 100_000`.

**7.**

```ts
const b = Buffer.from("é"); // two bytes
String(b.subarray(0, 1)) + String(b.subarray(1)); // "��"
```
Chunks may split a character anywhere.

**8.** Set `application/x-ndjson`, then for each record `if (!res.write(JSON.stringify(r) + "\n")) await once(res, "drain")`.

## C. Reason

**9.** An HTML form cannot send that type. A script on another site could, but the browser first sends a preflight, which you refuse.

**10.** Upload HTML labelled as an image. If you serve it back and the browser renders it as HTML, the script runs on your domain. Check the bytes, and send `nosniff`.

**11.** Only tiny ones. It is 33% larger and must be fully held in memory. Use multipart or a direct upload URL.
