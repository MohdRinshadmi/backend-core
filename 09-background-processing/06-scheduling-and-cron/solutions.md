# Scheduling and Cron — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Five Fridays (1, 8, 15, 22, 29) and the 13th, a Wednesday. Both day fields are restricted, so one is enough.

**2.** `*/10 * * * *`, `15 18 * * 1-5`, `5 0 1 1 *`.

**3.** Three servers have slightly different clocks, so `now()` would give three different keys. The planned time is the same for all.

## B. Build

**4.** Replace names by numbers before parsing, and `@daily` by `0 0 * * *`.

**5.** Only accept times that lie at most one tick back: `due.filter((t) => Date.parse(t) > Date.parse(until) - 60_000)`.

**6.** Clocks go forward on 14 March at 02:00, so 02:00–02:59 is missing. They go back on 7 November at 02:00, so 01:00–01:59 exists twice.

**7.** `hash(customerId) % 180` gives minutes after 02:00. The hash stays the same each day.

## C. Reason

**8.** 00:10 UTC on the 1st is still the previous day in Los Angeles. Periods must be calculated in the time zone of the customer, or the invoice has to state that UTC applies.

**9.** Up to 20 run at the same time, compete for the same rows, and all become slower. Skip if one is still running.

**10.** The exit code was monitored, not the result. Check size and age, and above all test restoring it regularly (Module 04, Topic 11).
