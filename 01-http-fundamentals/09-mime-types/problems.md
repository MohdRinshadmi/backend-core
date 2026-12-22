# MIME Types — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A better detector
Extend `detectType` to WebP, MP4, WOFF2, gzip and DOCX/XLSX. Return a confidence level, and compare with the `file` command over a folder of 100 files.

## 2. Safe image upload
Accept an image, check size and signature, decode and re-encode it, remove EXIF data (which can contain GPS coordinates), store it under a random name, and serve it safely.

**Hint:** the `sharp` library does the decoding. Limit the pixel count too, because a small file can decode to gigabytes.

## 3. Build a polyglot
In a local sandbox, create one file that is both a valid GIF and valid JavaScript. Show that `nosniff` stops it from running.

## 4. Versioned media type
Serve two shapes of the same resource, chosen by `Accept: application/vnd.course.v1+json` or `v2`.
