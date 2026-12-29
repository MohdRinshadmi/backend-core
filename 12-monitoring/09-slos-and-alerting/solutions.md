# SLOs and Alerting — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** 0.4% for 3 days is 4,320 minutes × 4 failures = 17,280. The outage was 15 minutes × 1,000 = 15,000. A small error rate over a long time adds up.

**2.** Each one-minute blip of 5% is above 1%, so each one starts a new page. None of them threatened the SLO: all 80 together used 9% of the budget.

**3.** The long window makes sure enough budget is at risk, so short blips do not fire. The short window makes sure the problem is still going, so the alert stops soon after it is fixed instead of staying on while the long window slowly recovers.

## B. Build

**4.** The thresholds never notice it (0.15% < 1%). The ticket rule needs the 3-day ratio above 0.1%, which happens after about 2 days. Over 10 days it uses 21,600 failures, half the budget, with no page at all, so the ticket is essential.

**5.** Track `slowRequests[m]` next to `errors[m]`, build prefix sums for it, and use the same `burn()` function with a latency budget, for example 1% for "99% under 300 ms".

**6.** Record the minute each alert stops. With a 1-hour window only, the fast-burn alert stays on for most of the hour after the outage. With the 5-minute short window, it stops about 5 minutes after the outage ends.

**7.** Recording rules for the error ratio over 5m, 30m, 1h, 6h and 3d. Alerts: `1h > 14.4*0.001 and 5m > 14.4*0.001` (page), `6h > 6*0.001 and 30m > 6*0.001` (page), `3d > 0.001 and 6h > 0.001` (ticket).

## C. Reason

**8.** 99.999% is 26 seconds a month. It needs multi-region redundancy and very careful releases, and its dependencies are probably not that reliable anyway. Ask what users actually need: probably 99% or 99.5% during working hours.

**9.** Ratios are jumpy at low traffic. Options: a minimum number of errors in the alert (`and errors > 5`), longer windows, synthetic traffic to keep the rate up, or an SLO counted in bad minutes or events rather than a ratio.

**10.** Go through each page: was it urgent, actionable, user-facing? Delete or turn into tickets the ones that were not. Replace cause and threshold alerts with SLO burn-rate alerts. Group and inhibit in Alertmanager. Fix the top recurring cause, and add runbooks.
