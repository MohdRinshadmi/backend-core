# Error Tracking and Profiling — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/profiling.ts`. Why does grouping by message without numbers give 3 issues, not 4?
2. Why does the NotFoundError issue have the most events but the lowest priority?
3. Why does `/health` take about 200 ms when it arrives with `/export`, even though it does no work?

## B. Build

4. Add line numbers to the fingerprint. Then simulate a new release where every line moved down 5 lines (rewrite the stack strings). What happens to the issue list?
5. Add a "spike" alert: an issue whose events in the last hour are 10 times its usual rate.
6. Move the `/export` work to a `worker_thread` and show that `/health` stays fast.
7. Add a second leak to the script, an event listener added on every request and never removed, and find it with heap sampling.

## C. Reason

8. Error rate is fine, but the error tracker shows a new issue in 1.5.0 affecting 3 users. Page, ticket or ignore?
9. Continuous profiling shows 1.5.0 uses 30% more CPU than 1.4.0 at the same traffic. How do you find why?
10. Memory grows for 6 hours after each deploy, then stays flat. Is it a leak?
