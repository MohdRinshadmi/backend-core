# MIME Types — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** PNG `89 50 4E 47 0D 0A 1A 0A`; JPEG starts `FF D8 FF`; DOCX `50 4B 03 04`, because it is a ZIP archive.

**2.** `image/png`. It reads the content and ignores the name.

**3.** Type `application`, vendor subtype `vnd.api`, JSON underneath, with one parameter.

## B. Build

**4.** Check two places: bytes 0–3 are `RIFF` and bytes 8–11 are `WEBP`. `RIFF` alone also matches WAV and AVI.

**5.**

```ts
const full = path.resolve(root, "." + path.posix.normalize(decodeURIComponent(url.pathname)));
if (!full.startsWith(root + path.sep)) return res.writeHead(403).end();
```
`root` must be absolute. Also catch errors from `decodeURIComponent`.

**6.** List the archive's entries. A DOCX contains `[Content_Types].xml` and a `word/` folder.

**7.** It has no signature on the allow-list. Refusing unknown content is the safe default.

## C. Reason

**8.** Re-encode images, which discards everything that is not pixels. Serve them with the right type and `nosniff`, ideally from a separate domain.

**9.** The browser refuses to run them, and the console reports a MIME type error.

**10.** The browser renders them, so an uploaded file containing a script runs on your domain.
