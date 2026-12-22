# Service Communication and API Gateways — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** All three start together, so only the longest one counts.

**2.** Without reviews: the page, with `reviews: null`. Without the product: 502, because the page would be useless.

**3.** Synchronous; asynchronous; asynchronous; synchronous.

## B. Build

**4.** Store every successful answer. If the call fails and the entry is under a minute old, use it and add a field such as `reviews_stale: true`.

**5.** `GET /products?ids=1,2,3` with a limit such as 100. Return found ones by ID, and let the caller deal with the missing.

**6.** It answers 504 at once, without doing the work, because nobody is waiting any more.

**7.** Read `x-request-id`, check its form, or create a UUID. Keep it in `AsyncLocalStorage`, add it to logs and outgoing calls, and return it in the response.

## C. Reason

**8.** Keep a copy of the name in the order service, updated by `CustomerRenamed` events. The order then also keeps the name from the time of purchase, if you want that.

**9.** 1 − 0.99²⁰ ≈ 18% of the time.

**10.** Take the combining out of the gateway and give it to BFFs owned by the frontend teams. The gateway only routes.
