# Scheduling and Cron — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Next time, quickly
`next(expression, after, zone)` without trying each minute: jump over months, days and hours that do not fit. Compare with the slow version at 10,000 random times, clock changes included.

## 2. Schedules from customers
Customers create their own schedules in your interface. How do you find due ones among a million, how do you spread them, and what do you show as "next run" around a clock change?

**Hint:** store `next_run_at` with an index, and calculate it anew after each run.

## 3. Catching up
Let each schedule choose between skip, once and all, with an upper limit. What happens after two weeks of downtime with a job per minute?

## 4. A watchman
A small service that receives signs of life and raises an alarm if one is missing. Who watches the watchman?
