# HTTP Status Codes — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What do the five families mean?
2. 401 or 403?
3. When is 201 right?

## Intermediate

4. When would you return 404 instead of 403?
5. Which codes are worth retrying?
6. 301 or 302 for a short-term campaign page?

## Advanced

7. How should a load balancer health check use status codes?
8. A batch endpoint has 8 successes and 2 failures. Which code?
9. An error happens in the middle of a streamed 200 response. What can you do?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Informational, success, redirection, client error, server error.

**2.** 401: not authenticated. 403: authenticated but not permitted.

**3.** When the request created a resource. Include its URL in `Location`.

**4.** When confirming that the resource exists would leak information.

**5.** 429, 502, 503 and 504, with backoff and jitter, for idempotent requests.

**6.** 302 or 307. Browsers cache a 301 and keep going to the old target afterwards.

**7.** 200 while ready, 503 when the instance should receive no traffic. A 4xx there usually means the check itself is misconfigured.

**8.** Commonly 200 with a result for each item, or 207 Multi-Status. Or make it all-or-nothing, so one code is accurate. Document whichever you choose.

**9.** The status is already sent. Abort the connection so the client sees an incomplete body, or send an error record inside the stream format.

</details>
