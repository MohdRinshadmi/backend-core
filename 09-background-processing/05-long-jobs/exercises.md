# Long Jobs — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/newsletter.ts`. Why is nobody missed in any of the three variants?
2. Change the batch size to 1 and to 20. What happens to the worst case, and what does it cost?
3. Why is person 6 forgotten, and not person 2?

## B. Build

4. Move the checkpoint before the sending, and look at what the script reports.
5. Add a highest ID at the start, so that people who sign up later get nothing.
6. Write an export to a CSV file that continues after a crash. What do you do with a half-written line?
7. Let the API return progress and an estimated remaining time.

## C. Reason

8. A migration must change 50 million rows during operation. How do you proceed?
9. The user cancels a newsletter after 10,000 of 40,000 mails. What does the interface say?
10. A colleague suggests a lease of 3 hours in place of checkpoints. What do you answer?
