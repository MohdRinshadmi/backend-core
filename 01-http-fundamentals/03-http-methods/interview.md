# HTTP Methods — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between GET and POST?
2. When do you use PUT and when PATCH?
3. What is HEAD for?

## Intermediate

4. PUT or POST for creating a resource?
5. Is DELETE idempotent if the second call returns 404?
6. 404 or 405?

## Advanced

7. Why may a proxy retry a PUT but not a POST?
8. How would you model "approve an expense report"?
9. Which problems come from reading a body on GET?

---

## Answer sketches

<details><summary>Show</summary>

**1.** GET reads, is safe, cacheable and repeatable. POST submits data to be processed, may change state, and must not be repeated blindly.

**2.** PUT sends the complete new resource. PATCH sends only changes.

**3.** Checking existence, size or freshness without downloading the body.

**4.** POST when the server assigns the URL, PUT when the client already knows it.

**5.** Yes. The state on the server is the same after one call or ten.

**6.** 404 when nothing exists at that URL. 405 when it exists but does not support the method.

**7.** If the connection dies, the proxy cannot know whether the request was processed. Repeating an idempotent method is harmless either way.

**8.** `POST /reports/7/approve`, or create an approval: `POST /reports/7/approvals`. The second records who and when, which suits auditing.

**9.** The specification gives it no meaning. Caches ignore it when building keys, and some clients, proxies and CDNs drop or reject it.

</details>
