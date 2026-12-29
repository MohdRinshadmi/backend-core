# Observability Basics — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The metric is aggregated by endpoint and minute only. The version was not a label, so the information was thrown away when the metric was recorded.

**2.** It is a single example. Other slow requests could be slow for other reasons. The wide-event comparison over all slow requests is the evidence.

**3.** Only `/cart` and `/checkout` load carts, so slow requests come only from those endpoints. They are over-represented as a side effect. The real causes are 100% among the slow requests.

## B. Build

**4.** With a threshold of 1 s, the eu requests (about 300 ms slower) do not cross it, so they hide. Lower the threshold or compare the latency distribution per field value, and eu shows up as a second, smaller effect.

**5.** Two versions double the series for that metric. A p99 per version would show v2 at once, but not the large carts. Metrics need you to choose the labels in advance.

**6.** 3.9 MB per 30,000 requests is about 130 bytes per request. 2,000 × 86,400 × 30 × 130 bytes ≈ 674 GB per month ≈ $337, before retention and indexing costs.

**7.** For example: route, method, status, duration, service version, region, pod, customer ID, plan, feature flags, payload sizes, cache hit, database time, error type, trace ID. Each field is one more question you can ask.

## C. Reason

**8.** That creates huge volumes of low-value lines, with a bill to match, and they still cannot be grouped easily. One rich event per request, plus traces for timing inside it, gives more insight for far less.

**9.** The ability to ask new questions: rich per-request events, traces, and links between signals. Dashboards only answer the questions someone thought of before.

**10.** Email addresses, names, IP addresses, payment details, free-text input. Keep IDs instead of personal data, hash or drop sensitive fields at the source or in the pipeline, limit retention and access (Topic 02).
