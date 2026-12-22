# Downloads — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/downloads.ts`. Why are there three requests for 8 MB with a break every 3 MB?
2. Which status and which `Content-Range` follow from `bytes=100-` for a file of 100 bytes?
3. Why is `-5` not given an apostrophe in the CSV, although it begins with `-`?

## B. Build

4. Remove `If-Range` from the client, and show that the result is broken.
5. Support several ranges (`bytes=0-9,50-59`) with `multipart/byteranges`.
6. Write a download client that loads four ranges at the same time and puts them together.
7. Stream a ZIP with all invoices of a customer, without storing it in between.

## C. Reason

8. A customer complains that the video does not start in Safari, while it works in Chrome. What do you check first?
9. Downloads of private files go through your server, and it is overloaded. What do you change?
10. An export has run for months. Since yesterday it stops after exactly 60 seconds. Where do you look?
