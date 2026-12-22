# Topic 05 — Image Processing

> A 29 kB file can become 7.5 GB in memory. A picture is a program for your decoder.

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

A **photo laboratory**.

A customer hands in a tiny packet labelled "poster, 50 × 50 metres". Before you unroll it, you read the **label** (**header**). Nobody unrolls that in a small shop (**decompression bomb**).

The customer's address is written on the back of the picture, without their knowing it (**metadata**). So you do not hand out the original, but make a **new print** (**re-encoding**). On it there is only the picture.

And nobody hangs a poster in a passport. You make three sizes at once, and each place gets the fitting one (**variants**).

## Why process at all?

A phone delivers 12 megapixels and 4 MB. A preview in a list needs 200 pixels and 10 kB. With 50 products on a page that is 200 MB against 500 kB.

In addition, re-encoding is **protection**: whatever was hidden in the file is gone afterwards.

## Compressed is not small

| | |
|---|---|
| File | 4 MB |
| In memory | width × height × 4 bytes: 4000 × 3000 × 4 = **48 MB** |

The size of the file says nothing about the memory. A single-coloured picture is compressed to almost nothing. From the script:

```
bomb: 29 kB, claims 50000 × 50000. Unpacked: 7.5 GB
```

**So first read the size from the header** (for PNG, 26 bytes are enough) and refuse above, say, 40 megapixels. And since a header can lie, **limit the unpacking** as well: never more bytes than width × height allow.

## sharp

Nobody writes their own decoder in production. `sharp` uses libvips, works in strips instead of with the whole picture, and is many times faster than JavaScript:

```ts
await sharp(input, { limitInputPixels: 40_000_000 })
  .autoOrient()                                           // 1. turn by EXIF, before it is thrown away
  .resize({ width: 800, withoutEnlargement: true })       // 2. smaller, never larger
  .webp({ quality: 80 })                                  // 3. new format, without metadata
  .toFile(output);
```

## Orientation

Phones often store a picture lying on its side, and write into the metadata (EXIF): "please turn by 90°". If you throw away the metadata without turning, **all portrait photos lie on their side**. So first turn, then throw away. `sharp` removes metadata by default, but only turns if you say so.

## Metadata

EXIF often contains the **GPS position** where the photo was taken, time, and the model of the device. Whoever sells their bicycle with a photo from their garage publishes their address. Remove it for everything that others can see. In the script it is gone after re-encoding, and so is a `<script>` appended to the file.

Two things are worth keeping: the colour profile (otherwise colours look pale, so convert to sRGB), and, if your users are photographers, the copyright notice.

## Making it smaller

The simplest way takes every tenth pixel. With fine patterns, that produces nonsense: a black-and-white striped shirt becomes completely black. Correct is the **average** of all pixels that end up in a new one, hence grey. Good libraries use better filters still (Lanczos).

Work from the original each time, never from an already reduced JPEG. Each time it is saved, quality is lost.

## Formats

| Format | For |
|---|---|
| **JPEG** | Photos, works everywhere |
| **PNG** | Drawings, screenshots, transparency. Far too large for photos |
| **WebP** | Both, about a quarter smaller than JPEG, works in all current browsers |
| **AVIF** | Smaller still, but slow to create |
| **SVG** | Logos, icons. Is **code**, so do not accept it from strangers without cleaning it |
| HEIC | What iPhones save. Convert on arrival |

Let the browser choose:

```html
<img src="w800.webp" srcset="w400.webp 400w, w800.webp 800w, w1200.webp 1200w" sizes="(max-width: 600px) 100vw, 400px"
     width="800" height="533" loading="lazy" alt="…">
```

`width` and `height` reserve the space, so that the page does not jump while loading.

## When to create the variants?

| | On upload, in a job | On first request |
|---|---|---|
| First view | Fast | Slow once |
| New size needed | All pictures again | Just use it |
| Storage | All variants, also unused ones | Only what is needed |
| Danger | Long queue after a large import | Somebody requests `w1`, `w2`, `w3` … and fills your storage |

For the second way, permit only a **fixed list of sizes** or sign the URL. Two requests at the same time for the same variant should calculate it only once (stampede, Module 05, Topic 05). In front of everything there is a CDN.

Keep the **original** in any case. In two years you will want another format.

## Names

```
images/{hash}/w800.webp
```

The name contains content and settings. The same name always means the same bytes, so `Cache-Control: public, max-age=31536000, immutable`. If you change the quality, a new version goes into the path.

## In production

- Processing needs CPU: in a **worker**, not in the web server (Module 09). Number of pictures at once = number of cores.
- The worker has limited memory, a time limit and no access to the network. Decoders are large C programs with a long list of security holes. Keep `sharp` up to date.
- Use a job per picture, so that one broken file does not hold up the others.
- Show something at once: a few bytes as a blurred preview (ThumbHash, BlurHash), stored in the database row.
- Video is the same in a larger size: ffmpeg, minutes instead of milliseconds, and usually a ready-made service.

## Common mistakes

- Checking only the size of the file.
- Enlarging small pictures. They get larger files and look worse.
- Creating thumbnails in the request.
- Delivering the original "for the time being", with the GPS position.
- A URL such as `/resize?url=…` that fetches any address: SSRF (Module 08, Topic 07).

## Advantages and disadvantages

**Advantages**

- Pages load many times faster.
- Hidden data and attached scripts disappear.
- Stable names can be cached for ever.

**Disadvantages**

- CPU and storage for every variant.
- Decoders are a popular target for attacks.
- Every format has its own peculiarities.

## When to use it, and when not

**Use it when**

- All pictures from users that others can see.

**Avoid it when**

- A medical or legal original must stay as it is. Then store it unchanged, and display a copy.
- Few pictures of your own: do it once while building the site.

## Interview questions

**How do you protect yourself against a decompression bomb?** Read width and height from the header and refuse too many pixels before decoding. Limit the output while unpacking, because the header may lie. Process it in a separate worker with limited memory.

**Why re-encode pictures from users?** It removes metadata such as the GPS position and anything attached, and proves that the file really is a picture. In addition it gets the right size and a modern format.

## Exercises

1. A JPEG has 6000 × 4000 pixels and 3 MB. How much memory does it need decoded, with 4 bytes per pixel?
2. After introducing thumbnails, all portrait photos from phones lie on their side. Why?

<details><summary>Answers</summary>

1. 96 MB, so 32 times the size of the file.
2. The EXIF data with the orientation was thrown away without turning the picture first. `autoOrient()` before resizing.
</details>

## Summary

Read the size from the header and refuse too many pixels before you unpack. Re-encode every picture from users: first turn it, then make it smaller, then save it without metadata. Create a fixed list of variants, in a worker or on the first request, and keep the original. Names from content and settings can be cached for ever.

## Quiz

1. How do you find out the size of a picture without decoding it?
2. Why is a limit on the file size not enough?
3. What is in EXIF data that should not become public?
4. Why not simply take every tenth pixel?
5. What must come before removing the metadata?

<details><summary>Quiz answers</summary>

1. It is in the header, within the first bytes.
2. Compressed, a huge picture can be tiny.
3. Above all the GPS position.
4. Fine patterns become nonsense. The average is correct.
5. Turning the picture by its orientation.

</details>

## Runnable code

- [code/images.ts](code/images.ts): PNG read and written without a library: size from the header, decompression bombs, hidden metadata, clean scaling and variants with stable names

---

← [Downloads](../04-downloads/) · [How Search Works](../06-how-search-works/) →
