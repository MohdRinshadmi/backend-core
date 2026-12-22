# Scheduling and Cron — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/cron.ts`. Why does `0 0 13 * 5` run six times in January 2027?
2. Write the expressions: every 10 minutes, weekdays at 18:15, on 1 January at 00:05.
3. Why is the planned time and not `now()` the key?

## B. Build

4. Teach the parser names: `mon-fri`, `jan`, and `@daily`.
5. Add a policy "skip" for missed runs to the scheduler.
6. Find all times in 2027 that are missing or exist twice in `America/New_York`.
7. Spread a daily job for 10,000 customers between 02:00 and 05:00 UTC, the same minute each day for each customer.

## C. Reason

8. A monthly invoice job runs on the 1st at 00:10 UTC. A customer in Los Angeles complains about orders in the wrong month. Why?
9. A clean-up planned for every minute normally takes 5 s. After an outage, it takes 20 minutes. What happens without protection?
10. The nightly backup reports "success" each day, but the file is empty. What was monitored, and what should have been?
