# MIME Types — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Look at the first 8 bytes of a PNG, a JPEG and a DOCX on your computer.
2. Rename `photo.png` to `photo.txt` and run `file --mime-type`. What does it say?
3. Break down `application/vnd.api+json; version=1`.

## B. Build

4. Add WebP to `detectType`.
5. Write a static file server that cannot be tricked into leaving its folder.
6. Tell a DOCX apart from an ordinary ZIP.
7. In the code, why is the SVG upload refused?

## C. Reason

8. A file begins with valid GIF bytes and is also valid JavaScript. How do you defend against it?
9. A site serves `.js` files as `text/plain` with `nosniff`. What happens?
10. Why is `text/html` a bad default for unknown files?
