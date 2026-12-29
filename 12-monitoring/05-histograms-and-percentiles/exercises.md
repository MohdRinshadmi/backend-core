# Histograms and Percentiles — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/percentiles.ts`. Why is the average twice the median?
2. Why is the average of the four p99s so far below the true p99?
3. Why does the closed-loop tester send only 802 requests instead of 1,000?

## B. Build

4. In part 2, give pod D only 2% slow requests. Compute the average of p99s, the true p99 and the merged estimate again. What changes?
5. Implement `quantile` for a histogram whose highest finite bucket is below the rank. What does Prometheus return, and why is that dangerous?
6. Choose buckets for a service whose requests take 2 to 20 ms, with an SLO of 50 ms and rare timeouts at 5 s.
7. Implement a hedged request in part 4: if a call takes more than 60 ms, send a second one and take the faster. How many pages are slow now, and what does it cost?

## C. Reason

8. Your dashboard shows a flat p50 and a p99 that doubled. What does that tell you, and what do you look at?
9. A colleague reports "p99 per minute, averaged over the day" as the daily p99. What do you say?
10. A service has 30 requests per minute. Is a p99 alert per minute useful?
