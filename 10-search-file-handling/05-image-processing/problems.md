# Image Processing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Your own image service
`/img/{signature}/w800,q80/{hash}.webp` with an HMAC over settings and hash. Why is the signature necessary, and where in the chain is the CDN?

## 2. Quality by measurement
Find the lowest quality for each picture at which the SSIM compared with the original is above 0.95. How much does that save on 100 photos against a fixed 80?

## 3. Duplicates that are not the same
Recognise the same picture in another size or format. Build a *perceptual hash*.

**Hint:** 9 × 8 pixels in grey, and for each whether the right neighbour is brighter: 64 bits. Compare by the number of different bits.

## 4. Attacks
Collect ten nasty files: bomb, cut off, wrong header, GIF with 10,000 frames, SVG with a script, picture with a ZIP attached. Your service must survive all of them.
