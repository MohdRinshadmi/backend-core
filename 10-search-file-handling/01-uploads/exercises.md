# Uploads — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/uploads.ts`. Why does the collecting variant need twice the size of the file?
2. Why is the parser tested with every portion size, and not only with a normal one?
3. What happens to `.part` files if the process itself is killed?

## B. Build

4. Accept several files in one request, with a limit per file and one for all together.
5. Check the first bytes while streaming, and break off after the first portion if the type is not allowed.
6. Write the job that deletes old `.part` files. What must it take care of?
7. Show the progress of an upload in the browser.

## C. Reason

8. Uploads work locally. In production, everything over 1 MB fails with 413, and there is nothing in your log. What is the reason?
9. A colleague wants to store invoices (50 kB, PDF) in Postgres, in the same transaction as the booking. Good or bad?
10. After introducing a second server, every second picture is missing. Why, and what do you do?
