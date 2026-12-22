# Image Processing — Cheat Sheet

```ts
import sharp from "sharp";
const SIZES = [100, 400, 800, 1600];

const meta = await sharp(file, { limitInputPixels: 40_000_000 }).metadata();     // reads only the header
if (!["jpeg", "png", "webp"].includes(meta.format!)) throw new Unsupported();

const turned = sharp(file, { limitInputPixels: 40_000_000 }).autoOrient();
for (const width of SIZES) {
  await turned.clone().resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`images/${hash}/w${width}.webp`);
}
```

```ts
sharp.concurrency(1);     // threads per picture
sharp.cache(false);       // in workers with little memory
```

| | JPEG | WebP | AVIF |
|---|---|---|---|
| Quality to start with | 80 | 80 | 50 |
| Creating it | fast | medium | slow |

```bash
exiftool photo.jpg | grep -i gps      # what does the photo reveal?
```
