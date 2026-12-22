# Object Storage — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/object-store.ts`. Why does the GET with the PUT link fail?
2. Why does signing not need a request to S3?
3. What does "delete folder `a/`" cost with a million objects?

## B. Build

4. Add `If-Match` to the store, and show a lost update that it prevents.
5. Build `list` with pages: at most 1,000 keys and a token for continuing.
6. Write the clean-up job that finds rows without a file and files without a row.
7. Start MinIO in Docker and call it with the `presign` function of the script.

## C. Reason

8. A user leaves, and you have to delete all their files. Keys are `blobs/<sha256>`. What do you have to look out for?
9. The bill doubles, although no more is stored. Where do you look?
10. A support employee forwards a customer's presigned link by mail. What can happen, and how do you limit it?
