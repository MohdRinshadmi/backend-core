# Dashboards — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Checkout has 2% of the traffic. Its 9% errors add only 0.18 percentage points to the total, which is dominated by the busy routes with 0.3%.

**2.** The wait grows with ρ / (1 − ρ): at 70% that is about 2.3, at 95% it is 19. Near full use, every small burst has to queue, and the queue drains slowly.

**3.** Each point covers 30 minutes. 30 seconds at 40% and 1,770 seconds at 0.2% average to about 0.9%.

## B. Build

**4.** Orders per minute drop by about 9% compared with the same time last week. A business panel shows the cost in money, which often gets attention faster than a technical one.

**5.** Utilization halves to about 47%, and the wait drops to almost nothing. More capacity moves you down the curve, as long as the database can take more connections.

**6.** The 1-minute rate during the spike is about 20% to 40%. The max over each 30-minute step keeps it, so the weekly view shows the spike clearly.

**7.** For example: SLO status, request rate, error share and p99 at the top; RED per important route; CPU, memory, event loop lag; pool use and waits; dependency latency and errors; orders per minute; deploy annotations everywhere.

## C. Reason

**8.** Saturation panels: CPU throttling, event loop lag, connection pool waits, outgoing request queues. Utilization at 60% says nothing about waiting.

**9.** Create one standard overview for on-call, link it from every alert, and keep a few drill-down dashboards. Archive the rest after checking view counts. Keep the survivors in git.

**10.** They were averaged away in the coarse weekly step. Review with max-based panels, an SLO error budget graph (Topic 09), and a list of incidents, instead of trusting the shape of a zoomed-out line.
