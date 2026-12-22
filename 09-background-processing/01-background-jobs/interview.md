# Background Jobs — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a background job?
2. What does status 202 mean?
3. What is the difference between a web process and a worker?

## Intermediate

4. What belongs in a job payload?
5. Why is an unawaited promise not a background job?
6. How does a client find out that a job has finished?

## Advanced

7. How do you decide what stays in the request?
8. How do you move an existing slow endpoint to jobs without breaking clients?
9. How do you prevent jobs from harming the web traffic?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Work that is stored and done later by another process, independent of the request that caused it.

**2.** The request was accepted, but the work is not finished. The result is unknown at this time.

**3.** The web process answers requests. The worker takes jobs from a queue. They share code but are scaled and restarted separately.

**4.** A type, IDs, a version, and values that must stay as they were. No secrets and no large objects.

**5.** It exists only in memory. It is lost when the process ends, is not repeated, and is not limited.

**6.** By polling a status address, through SSE or WebSocket, or through a webhook or mail if it takes long.

**7.** By asking whether the client needs the result to continue. Checks and the main change stay. Side effects and slow partners go.

**8.** Offer a new endpoint or an opt-in such as `Prefer: respond-async`, keep the old one for a while, and measure who still uses it.

**9.** Separate processes, a limited number of database connections, limited concurrency, and perhaps a read replica for heavy reports.

</details>
