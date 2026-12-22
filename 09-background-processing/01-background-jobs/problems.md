# Background Jobs — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Find what is hidden
Search a project of yours for promises that nobody awaits. Which of them would lose something important in a deploy?

**Hint:** the ESLint rule `@typescript-eslint/no-floating-promises`.

## 2. A complete export
`POST /exports` creates a job, the worker writes a CSV file, and the client downloads it through a signed link that expires after an hour. What happens if somebody orders ten exports?

## 3. From slow to fast
Take a route with at least three external calls. Measure it, move everything possible to jobs, and measure again. What does the interface have to say differently now?

## 4. Same code, two processes
Split an application into `web` and `worker` with a shared code base. Show that a job with an endless loop no longer affects any request.
