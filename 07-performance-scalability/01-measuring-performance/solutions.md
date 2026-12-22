# Measuring Performance — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Mean 26.1. p90 is the 9th value: 9. The mean is three times as high as what 9 of 10 experience.

**2.** The first waits during the hang and counts one slow request per connection. The second goes on sending on time and counts everyone who had to wait.

**3.** About 10 / (1 − 0.9) = 100 ms.

## B. Build

**4.**

```ts
const percentile = (v: number[], p: number) =>
  [...v].sort((a, b) => a - b)[Math.max(0, Math.ceil((p / 100) * v.length) - 1)];
```

**5.** Counts per bucket with fixed borders, e.g. 1, 2, 5, 10, 20, 50 … ms. Merging means adding up the counts. The percentile is the border of the bucket in which the wanted position lies.

**6.** Start with `performance.now()`, and record on `res.on("finish")`. Use the route pattern `/orders/:id` as a label, not the URL, or there will be millions of series.

**7.** At first flat, then a sharp bend: the knee. Normal load should stay well below it.

## C. Reason

**8.** Hardly. Many gain 20 ms and a few lose more than a second. Find out who they are.

**9.** At what is not measured: network, TLS, size of the response, queues in front of your code, the browser.

**10.** 1 − 0.99³⁰ = 26%. Fewer calls help more than faster ones.
