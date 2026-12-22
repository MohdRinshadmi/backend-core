# Backups and Daily Operations — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Nightly backup at 02:00, and the disk dies at 17:00. What is lost, with and without log archiving?
2. Run `code/restore.ts`. Why is the restored copy not put in place of the live database?
3. Restore takes four hours, and the business expects one. What are the options?

## B. Build

4. Write a script that backs up, restores elsewhere and checks the result.
5. Protect yourself from an `UPDATE` without `WHERE`.
6. Create a role for the application that cannot drop tables.
7. In the script, replay to one change too many. What do you see?

## C. Reason

8. An attacker has your cloud administrator key. Which backups survive?
9. A customer demands deletion of their data. What about backups?
10. The disk is 95% full. You delete half of a table, and the disk is still 95% full. Why?
