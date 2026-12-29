# Containers — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/layers.ts`. Why do ten images need 600 MB and not 2,220 MB?
2. Container A deletes `/etc/motd`. Why does container B, from the same image, still see it?
3. Why does the image with `RUN install` followed by `RUN rm` weigh 150 MB more?

## B. Build

4. Add an eleventh service that uses Node 20 instead of 22. How much more space does it need, and why?
5. Write a function `history(img)` that prints each layer with its size, like `docker history`.
6. Write a function that lists every file that is hidden by a whiteout but still present in a lower layer. Run it on the leaky image.
7. Change `read` so that a directory whiteout (`/var/cache/apt/` deleted) hides every file below it.

## C. Reason

8. A colleague says: "We run containers, so the server's kernel version does not matter any more." What do you answer?
9. Your security team wants to run code uploaded by customers in containers on the same hosts as your API. What would you point out?
10. The image is 1.6 GB, and each deploy takes four minutes to pull it on every node. Where would you look first?
