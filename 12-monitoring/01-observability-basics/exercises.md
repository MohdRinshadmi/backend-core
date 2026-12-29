# Observability Basics — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/signals.ts`. Why can the p99 metric not tell you that only v2 is affected?
2. Why is one slow trace not enough to conclude that the database is the cause for all slow requests?
3. Why does `endpoint=/checkout` appear among the suspects, although it is not the cause?

## B. Build

4. Add a second, independent problem to the script: the `eu` region is 300 ms slower for all requests from minute 7. Does the wide-event analysis find both?
5. Add a metric labelled by version. How many more series does it cost, and would it have been enough to find the problem?
6. Compute what the logs would cost per month at 2,000 requests per second, if 1 GB costs $0.50 to ingest.
7. Write the wide event your own service should emit for each request: list every field and why.

## C. Reason

8. A colleague wants to log every function entry and exit at debug level "for observability". What do you say?
9. Your company has great dashboards, but each incident still takes hours to explain. What is probably missing?
10. Which data in wide events could be a privacy problem, and what do you do about it?
