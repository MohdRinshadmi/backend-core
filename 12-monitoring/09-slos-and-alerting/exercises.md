# SLOs and Alerting — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/slo.ts`. Why did the slow burn use more budget than the outage?
2. Why does the 1-minute threshold rule produce 80 false pages?
3. Why does the burn-rate rule need both a long and a short window?

## B. Build

4. Change the slow burn to 0.15% for 10 days. Which rules notice it, and when?
5. Add a latency SLI to the script: each minute has a share of requests over 300 ms. Alert on it with the same burn-rate rules.
6. Count how many minutes each alert stays firing after the outage ends, with and without the short windows.
7. Write the Prometheus recording and alerting rules for all three burn-rate tiers for an `api` job.

## C. Reason

8. A team wants a 99.999% SLO for an internal admin tool. What do you say?
9. Your service has 50 requests an hour at night. One error makes the burn-rate alert fire. What do you do?
10. The on-call person was paged 30 times last week. How do you fix it?
