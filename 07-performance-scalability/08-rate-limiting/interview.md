# Rate Limiting — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is rate limiting?
2. What does the server answer?
3. How does a token bucket work?

## Intermediate

4. How does a sliding window with two counters work?
5. By what do you identify the caller?
6. Where in the architecture do you limit?

## Advanced

7. Design a rate limiter for 100,000 requests/s across 50 servers.
8. Rate limit or concurrency limit?
9. How do you introduce limits without harming customers?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Limiting the number of requests per caller and time.

**2.** 429 with `Retry-After`.

**3.** It fills at a constant rate up to its capacity. Each request takes a token, and without one it is refused.

**4.** The previous window counts by the share that still lies in the period being viewed. The result is an estimate that is very good in practice.

**5.** After login by user or key. Before that by IP, in combination with the account for the login.

**6.** Coarsely at the edge, finely in the application.

**7.** Local buckets with portions from sharded Redis, atomic scripts, a small tolerated inexactness, and a local limit in case of failure.

**8.** The first protects against too many per unit of time, the second against too many at once. If requests become slower, only the second helps.

**9.** Observe first, take limits from real percentiles, inform those affected, send headers, and then enforce step by step.

</details>
