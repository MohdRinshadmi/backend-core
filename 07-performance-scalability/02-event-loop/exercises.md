# The Event Loop — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/event-loop.ts`. How long does the 10 ms timer take if a calculation is running, and why?
2. Why do four hashes take about as long as one, but eight take longer?
3. A handler contains `await Promise.resolve()` after each step of a long calculation. Does this help other users?

## B. Build

4. Write `chunked(items, fn, ms)` that lets others go first after every `ms` milliseconds.
5. Write `mapLimit(items, n, fn)`, with at most `n` at a time.
6. Build a small page showing delay and utilisation of the loop.
7. Make a server refuse requests (503) when the delay is over 200 ms.

## C. Reason

8. `/health` sometimes takes four seconds, and the orchestrator kills the process. The route does nothing. Why?
9. A report with 200,000 rows is created in JavaScript. What would you suggest?
10. Someone increases `UV_THREADPOOL_SIZE` to 128 to "make Node faster". What do you say?
