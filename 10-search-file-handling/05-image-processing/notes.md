# Image Processing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Label first, then unpack with a limit, then make a new print.

## Order
header → pixels ≤ limit → turn → smaller → sRGB → new format without metadata

## Memory
width × height × 4. 12 MP ≈ 48 MB. Times the number at once!

## Variants
fixed list (100, 400, 800, 1600) · never enlarge · always from the original · name = hash + settings

## What trips people up
- The ready-made `sharp` reads AVIF but not HEIC from iPhones. That needs your own build of libvips, or another converter first.
- Animated GIFs: each frame counts. 500 frames × pixels.
- `sharp` uses its own threads (libuv). `UV_THREADPOOL_SIZE` and `sharp.concurrency()` together decide the load.
- PNG from a photo is larger than the JPEG it was made from.
- Transparent PNG to JPEG: the background turns black, if you do not choose one.
- `limitInputPixels` in sharp is about 268 megapixels by default. That is too much for a small worker.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
