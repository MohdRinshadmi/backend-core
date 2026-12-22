# Safe Methods — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a safe method?
2. Name them.
3. Can GET requests have side effects?

## Intermediate

4. Safe or idempotent?
5. How does this relate to CSRF?
6. How do you handle one-click links in emails?

## Advanced

7. What can infrastructure do because GET is safe?
8. When is POST right for a read?
9. How could you enforce safety rather than rely on discipline?

---

## Answer sketches

<details><summary>Show</summary>

**1.** One where the client asks only to read, not to change anything.

**2.** GET, HEAD, OPTIONS and TRACE.

**3.** Incidental ones such as logs. Not the action the user would be held responsible for.

**4.** Safe: no change requested. Idempotent: repeating has the same effect. Safe implies idempotent.

**5.** Other sites can easily cause a GET, with cookies in some cases. If GET changes state, forging it is trivial.

**6.** The link opens a page, and a button on it sends a POST.

**7.** Prefetch, cache, retry, hedge by sending a second copy to reduce latency, and route to replicas.

**8.** When the query is too large or too sensitive for a URL. You lose caching and automatic retries. A `QUERY` method has been proposed at the IETF for exactly this: safe, with a body.

**9.** Read-only database transactions for safe methods, linting, and tests that compare state before and after each GET.

</details>
