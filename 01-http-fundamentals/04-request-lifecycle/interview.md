# HTTP Request Lifecycle — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What happens when you type a URL and press Enter?
2. What is middleware?
3. What is TTFB?

## Intermediate

4. Connection refused or connection timed out?
5. 502, 503 or 504?
6. Why generate a request ID?

## Advanced

7. A page takes 2 seconds. How do you investigate?
8. How should timeouts relate across layers?
9. The client disconnects halfway. What should the server do?

---

## Answer sketches

<details><summary>Show</summary>

**1.** DNS lookup, TCP handshake, TLS handshake, HTTP request, server processing, response, rendering. Then mention caches and connection reuse, which can skip most of it.

**2.** Functions that run around your handler, each able to change the request, answer early, or pass control on.

**3.** Time to first byte: from starting the request to receiving the first byte of the response.

**4.** Refused: the host replied that nothing listens there. Timed out: no reply, often a firewall or wrong address.

**5.** Invalid reply from upstream; no capacity or unavailable; upstream too slow.

**6.** To connect all logs and errors from one request, across services, and to let users quote it in a support ticket.

**7.** Split the time by stage with DevTools or curl. If TTFB dominates, use traces to find the slow call in the server. If setup dominates, look at distance and reuse. If download dominates, look at size.

**8.** Each inner timeout is shorter than its caller's, so the layer that knows most fails first and can respond properly.

**9.** Cancel work that only served the response. Let state changes finish or roll back cleanly, never stop half-way.

</details>
