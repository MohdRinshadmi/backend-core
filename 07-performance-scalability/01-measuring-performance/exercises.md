# Measuring Performance — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Calculate mean and p90 of `5, 5, 6, 6, 7, 7, 8, 8, 9, 200`.
2. Run `code/latency.ts`. Why do the two load tests report such different p99 values for the same server?
3. A service needs 10 ms per request without load. How long at 90% utilisation, with one worker?

## B. Build

4. Write `percentile(values, p)`.
5. Write a histogram that can be merged across servers.
6. Write middleware that measures the duration per route.
7. Test your own API with a fixed rate, doubling it every minute. Draw p95 against the rate.

## C. Reason

8. After a change the mean falls from 80 to 60 ms and p99 rises from 400 to 1,500 ms. Better?
9. The dashboard shows 40 ms, but users complain of three seconds. Where do you look?
10. A page makes 30 calls, each with p99 = 1 s. How many pages are affected?
