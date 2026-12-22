# Image Processing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/images.ts`. Why are *two* limits needed against bombs?
2. How much memory do 8 pictures of 24 megapixels need at the same time?
3. Why is the variant `w1600` in the script only 1,200 wide?

## B. Build

4. Read width and height from a JPEG header.
5. Add a centre crop to the script: 200 × 200 from any picture, without distortion.
6. Write the worker with `sharp`: take a job, create variants, store, and set the state.
7. Build `/images/:hash/w:size.webp`, which creates the variant on the first request, and only once with 50 requests at the same time.

## C. Reason

8. Two million pictures need a new size. Compare "all now" and "on demand".
9. The worker dies now and then without an error, exit code 137. What happened, and what do you change?
10. Users want to upload SVG logos. What do you allow?
