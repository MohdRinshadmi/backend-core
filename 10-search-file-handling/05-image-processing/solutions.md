# Image Processing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** One checks what the header claims. The other applies when it lies: "10 × 10", but 30 MB of data.

**2.** 8 × 24 million × 4 = 768 MB. So limit the number at once to the memory, not only to the cores.

**3.** The original is 1,200 wide. Enlarging brings no details, only a larger file.

## B. Build

**4.** Go through the segments: `FF` + marker + length. In `FFC0` to `FFCF` (without C4, C8 and CC), height and width are at offsets 5 and 7 of the segment.

**5.** Choose the factor so that the *shorter* side is 200, scale down, and cut the rest evenly from both sides.

**6.** As in Module 09: claim, download to a temporary file, `sharp` in a loop, store with fixed names, then `ready`. Repeating it yields the same names, so it is idempotent.

**7.** A `Map` from name to promise within a process. Across several servers a short lock, or accept that it is calculated twice. Only sizes from the list, otherwise 404.

## C. Reason

**8.** "All now": with 0.2 s per picture and 8 cores about 14 hours of calculation, and it costs storage for pictures nobody looks at. "On demand" spreads it, but makes the first view slow. Often best: the newest in advance, and the rest on demand.

**9.** The kernel ended it because of too much memory. Lower the limit for pixels, fewer pictures at once, `sharp.cache(false)`, or more memory.

**10.** Convert to PNG on arrival and only deliver that. If it has to stay SVG: clean it with DOMPurify, deliver it from a separate domain, and only include it with `<img>`, where no scripts run.
