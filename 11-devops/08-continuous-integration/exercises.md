# Continuous Integration — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/pipeline.ts`. Which single job would you speed up first, and why?
2. Why does the split by count leave one runner with 840 s?
3. Why does one retry bring red builds from 18% down to below 0.5%?

## B. Build

4. Add a job `e2e tests` (300 s) that needs `image`. What is the new critical path and duration?
5. Change part 2 so the cache key forgets the Node version. What goes wrong when the team moves to Node 24?
6. Add 5 more flaky tests at 1% to part 4. Calculate the red rate before you run it.
7. Add `apps/mobile` depending on `packages/auth` to part 5. What does a change in `packages/auth` now affect?

## C. Reason

8. Your pipeline takes 35 minutes, and developers merge without waiting. What do you do first, second and third?
9. A test fails once a week, always on Monday mornings. What is your first guess?
10. A contributor's pull request from a fork changes the workflow file to print all secrets. What protects you?
