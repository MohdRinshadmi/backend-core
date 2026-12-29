# Coverage and Mutation Testing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/mutation.ts`. Which single mutant does suite A kill, and why?
2. Why does suite B have lower line coverage than suite A?
3. Explain why `subtotal - discount` → `subtotal + discount` is equivalent.

## B. Build

4. Add a test to suite B that kills `"*" -> "/"` on line 5. How many other survivors does it kill?
5. Add a mutator that replaces a number literal `n` with `n + 1`. How many new mutants are there, and does suite C kill them?
6. Simplify the coupon line so the equivalent mutant on line 8 disappears. Does C still pass?
7. Add branch reporting to the coverage part: print the V8 block ranges with count 0 for each suite.

## C. Reason

8. Your manager wants a 90% coverage gate on the whole repository. What do you propose instead?
9. A mutation run on your service takes 9 hours. How do you bring it into PRs?
10. Which code in a backend is worth mutation testing, and which is not?
