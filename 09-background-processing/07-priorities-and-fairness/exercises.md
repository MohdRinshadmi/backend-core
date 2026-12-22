# Priorities and Fairness — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/fairness.ts`. Why does the big customer need 500 s with a limit of 2?
2. Why does the job with priority 10 wait 540 s with ageing, when all the others have priority 1?
3. What changes with eight workers for the 1,020 jobs, for each of the three strategies?

## B. Build

4. Combine: in turn, plus at most 3 per customer, but the limit applies only if others are waiting.
5. Make "in turn" fair by *time used*, not by number of jobs. Test with jobs of different length.
6. Add weights: gold customers get three turns, the others one.
7. Build a pool that prefers videos and helps with mails.

## C. Reason

8. Every team wants "high" priority for its jobs. How do you resolve that?
9. The partner allows 100 calls a minute. You have 10 workers with 10 calls each. What goes wrong when an eleventh is added?
10. Average waiting time is 2 s, and a customer complains about an hour. How do you find it?
