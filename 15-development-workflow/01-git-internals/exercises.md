# Git Internals — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/objects.ts`. Why does the README blob have the same ID in both commits?
2. Why is the second commit's ID different in part 5, although its tree and message did not change?
3. Why does the 1 MB file not take 53 MB?

## B. Build

4. Extend the script to write an annotated tag object by hand and verify it with `git cat-file -p`.
5. Write a function that reads an object from `.git/objects` (inflate, split header and content) and prints it.
6. Write a tree with a subdirectory by hand. How are trees inside trees encoded?
7. Make a commit with two parents (a merge) by hand and check `git log --graph`.

## C. Reason

8. Someone committed a 2 GB video and then deleted it in the next commit. Is the repository small again?
9. Why can two people create commits offline and later share them without ID collisions?
10. You committed in detached HEAD and switched to `main`. Where are your commits, and how long do you have?
