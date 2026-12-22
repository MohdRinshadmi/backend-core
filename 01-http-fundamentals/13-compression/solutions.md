# Compression — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Measure

**1.** Use the curl command in the cheat sheet, twice. Text usually shrinks by 70–90%.

**2.** JPEG: about the same. CSV: much smaller. Random: slightly larger, because there is nothing to find and the format adds a header.

**3.** Level 6 is usually clearly smaller than 1. Level 9 costs noticeably more time for a very small gain.

## B. Build

**4.** `if (!encoder || json.length < 1024) return res.end(json)`. For streams of unknown size, decide from the first chunk.

**5.** If `req.headers["content-encoding"] === "gzip"`, pipe through `zlib.createGunzip()` and count the **output** bytes, stopping at your limit.

**6.** After each write, call `gzip.flush(zlib.constants.Z_SYNC_FLUSH)`.

**7.** Parse quality values and drop encodings with `q=0`. The word test in the script ignores them.

## C. Reason

**8.** `Vary: Accept-Encoding`. The CDN stored the Brotli copy and gave it to everyone.

**9.** Probably not. The transfer takes microseconds, while compressing costs CPU on both sides.

**10.** When attacker-chosen text matches part of a secret on the same page, the compressed response is slightly shorter. By trying many guesses and watching sizes, the attacker recovers the secret.
