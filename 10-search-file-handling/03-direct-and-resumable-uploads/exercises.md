# Direct and Resumable Uploads — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/resumable.ts`. Why does the server answer 409 to a wrong offset, instead of simply accepting the bytes?
2. Why does one piece need about 3.2 GB for a file of 1 GB?
3. Why may "finished" be called twice?

## B. Build

4. Upload the parts in the script with three at a time, and repeat failed ones.
5. Add a checksum per PATCH to the tus server. What does it do with damaged data?
6. Write the endpoint that signs URLs for the next ten parts, only for the owner of the upload.
7. Let the server of the script write to a file, and continue after *its* restart.

## C. Reason

8. A user announces 1 MB and uploads 5 GB with a presigned PUT. What does that cost you, and how do you limit it?
9. Uploads work with curl, but not in the browser. What is missing?
10. Should the virus scan run before or after `ready`?
