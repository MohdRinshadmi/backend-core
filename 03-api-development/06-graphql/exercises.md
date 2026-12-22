# GraphQL — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Try it

1. Use GitHub's GraphQL Explorer. Get your name and your five most recent repositories with their star counts in one request.
2. How many REST calls would the same data need?
3. What does `[Comment!]!` promise?

## B. Build

4. Run `code/dataloader.ts`. Where do 51 and 2 come from?
5. Remove the code that restores the key order. What breaks?
6. Add a maximum batch size of 100.
7. Write a depth limiter.

## C. Reason

8. A client sends `friends { friends { friends { name } } }` with 100 friends each. How many objects?
9. Your dashboard shows a 0% error rate, yet users complain. Why?
10. `user(id)` checks permissions. How could an attacker still read a private user?
