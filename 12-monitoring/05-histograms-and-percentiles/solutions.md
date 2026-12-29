# Histograms and Percentiles — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The 3% slow requests take 20 to 50 times longer than the others. They add as much to the sum as all fast requests together. The median ignores how slow the slow ones are.

**2.** Three pods have no slow requests in their top 1%, so their p99 is 80 ms. Only D's p99 is high. But D's slow requests are 2% of all requests, so the overall top 1% consists entirely of them.

**3.** During the 2-second freeze, it waits for one answer and sends nothing else. Real users would have sent about 200 requests in that time.

## B. Build

**4.** D's slow share becomes 0.5% of all requests, below 1%. The true p99 drops to the fast range, close to the pods' 80 ms, and the merged estimate follows. A p99.9 would still show D's problem.

**5.** If the rank falls into the `+Inf` bucket, Prometheus returns the upper bound of the highest finite bucket. The real value could be ten times higher. Always have a bucket above your worst normal latency.

**6.** For example 0.002, 0.005, 0.01, 0.015, 0.02, 0.03, 0.05, 0.1, 0.5, 1, 5. Dense in the normal range, one at the SLO, a few for the tail and the timeout.

**7.** Most slow calls are cut to about 60 to 110 ms, so far fewer pages exceed the backend's p99. The price is about 1% more requests (the hedges), and work wasted on the slower copy.

## C. Reason

**8.** Most requests are fine, but a subgroup got much slower: one route, one customer, one pod, one kind of input. Split the p99 by route and pod, then look at traces of slow requests and compare them with normal ones (Topic 01).

**9.** That is not the daily p99, and can be far off. Merge the histograms over the day: `histogram_quantile(0.99, sum by (le) (increase(..._bucket[1d])))`.

**10.** No. With 30 requests, the p99 is simply the slowest request, so the alert would fire on single outliers. Use a longer window, the share of requests over a threshold, or an SLO burn-rate alert (Topic 09).
