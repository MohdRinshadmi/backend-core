# Topic 09 — MIME Types

> MIME types are the naming system behind `Content-Type`: a registered label of the form `type/subtype`.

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

MIME types are like the **Latin names of plants**. "Bluebell" means different flowers in different countries. *Hyacinthoides non-scripta* means one, everywhere, because a registry says so.

`image/png` works the same way: a family (`image`), a species (`png`), and a public registry (IANA) that keeps every browser, server and phone in agreement.

The extension `.png` is only a name tag the file wears. The real test is the DNA: its first few bytes.

## Structure

```
application/vnd.github.raw+json; charset=utf-8
└─ type ──┘ └── subtype ─┘ └suffix┘ └ parameter ┘
```

- **Type**: `text`, `image`, `audio`, `video`, `font`, `application`, `multipart`, `message`, `model`.
- **Subtype prefix**: `vnd.` is vendor-specific, `prs.` personal, `x-` an old unregistered convention.
- **Suffix**: `+json`, `+xml`, `+zip` name the underlying format, so a generic JSON parser still works on `application/problem+json`.

The name comes from email: *Multipurpose Internet Mail Extensions*. The formal term today is "media type", and IANA keeps the registry.

## Common types

| Extension | Type | Extension | Type |
|---|---|---|---|
| .html | `text/html` | .png | `image/png` |
| .css | `text/css` | .jpg | `image/jpeg` |
| .js, .mjs | `text/javascript` | .webp | `image/webp` |
| .json | `application/json` | .svg | `image/svg+xml` |
| .pdf | `application/pdf` | .mp4 | `video/mp4` |
| .zip | `application/zip` | .woff2 | `font/woff2` |
| .csv | `text/csv` | .wasm | `application/wasm` |

## Sniffing

The extension is a hint, the header is a claim, and the bytes are the evidence. Many formats begin with a fixed signature, or "magic number":

```ts
const SIGNATURES: [string, number[]][] = [
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/gif", [0x47, 0x49, 0x46, 0x38]],
  ["application/pdf", [0x25, 0x50, 0x44, 0x46, 0x2d]],
  ["application/zip", [0x50, 0x4b, 0x03, 0x04]],      // also .docx, .xlsx, .jar
];
export function detectType(buf: Buffer): string | null {
  return SIGNATURES.find(([, sig]) => sig.every((b, i) => buf[i] === b))?.[0] ?? null;
}
```

Text formats (CSV, SVG, JSON) have no signature and cannot be identified this way.

## Security

- **SVG is a document, not just a picture.** It can contain `<script>`. Serving user-uploaded SVG from your main domain is stored XSS. Convert it to PNG, sanitise it, or serve it from a separate domain.
- **Polyglot files** are valid in two formats, for example a GIF that is also JavaScript. A correct signature does not prove a file is harmless. Re-encode images.
- Always send `X-Content-Type-Options: nosniff` with user content.

## In production

- Serve user uploads from a separate domain, such as `usercontent.example.net`, so that a hostile file cannot reach your cookies.
- Store the type you **detected** on upload, and serve that. Do not trust the uploader's `Content-Type`.
- When adding a new file format to a site, check that the CDN and web server know its type. An unknown `.wasm` or `.avif` often arrives as `application/octet-stream`.

## Common mistakes

- Serving JavaScript modules or WASM with the wrong type. Browsers refuse to run them.
- Omitting `charset=utf-8` on `text/html`, which can produce mojibake such as `cafÃ©`.
- Falling back to `text/html` for unknown files. Use `application/octet-stream`, which downloads instead of rendering.

## Advantages and disadvantages

**Advantages**

- One worldwide vocabulary, extendable through vendor types and suffixes.
- Browsers can choose the right viewer, player or parser at once.

**Disadvantages**

- Nothing connects the label to the content. Mislabelled files are common.
- Some formats share a signature, and text formats have none.

## When to use it, and when not

**Use it when**

- Set one for every file you serve, from a lookup table with a safe default.
- Check signatures on every upload.

**Avoid it when**

- Do not decide security questions from the extension or the declared type alone.
- Do not invent types when a registered one exists.

## Interview questions

**How do you validate an uploaded image?** Check size, check the signature, decode and re-encode it with an image library, store it under a generated name, and serve it with the right type and `nosniff`.

**Why use a vendor type?** It can carry a version or shape: `Accept: application/vnd.acme.v2+json` (Module 03).

## Exercises

1. Run `detectType` on a `.docx`. What comes back, and why?
2. Write a static-file lookup from extension to type with a safe default.

<details><summary>Answers</summary>

1. `application/zip`: Office files are ZIP archives. Look inside for `word/` to be sure.
2. `const type = MAP[path.extname(file).toLowerCase()] ?? "application/octet-stream"`.
</details>

## Summary

A MIME type is `type/subtype` with optional suffix and parameters, registered with IANA. The extension is a hint, the header is a claim, and the first bytes are evidence. Use `application/octet-stream` for unknown files and `nosniff` for user content. Treat SVG as active content.

## Quiz

1. What are the two halves of a MIME type called?
2. What does `+json` mean in a subtype?
3. Which type is the safe default for unknown files?
4. Why is SVG risky?
5. What are the first bytes of a PDF?

<details><summary>Quiz answers</summary>

1. Type and subtype.
2. The underlying format is JSON, so any JSON parser can read it.
3. `application/octet-stream`.
4. It can contain scripts.
5. `%PDF-`.

</details>

## Runnable code

- [code/detect-type.ts](code/detect-type.ts): Finds a file's real type from its first bytes and applies an upload policy that catches lies

---

← [Content Types](../08-content-types/) · [Cookies](../10-cookies/) →
