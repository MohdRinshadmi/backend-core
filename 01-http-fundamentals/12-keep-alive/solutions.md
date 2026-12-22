# Keep-Alive — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Observe

**1.** `Re-using existing connection`. The second request shows no TCP or TLS lines.

**2.** 300 without, 1 with.

**3.** It closes the socket after the response and opens a new one next time, even with `keepAlive: true`.

## B. Build

**4.** 10. The other requests queue in the agent.

**5.** The `end` event never fires, the socket never returns, and the benchmark stops at the first request.

**6.** `setInterval(() => server.getConnections((_, n) => console.log(n)), 1000)`.

**7.** Occasionally you see `ECONNRESET`. Node's agent retries nothing for you. Fix it with a longer server timeout, and retry idempotent requests.

## C. Reason

**8.** Existing connections stay on the old pods. Close connections after a maximum age, or use a proxy that balances each request.

**9.** HTTP/1.1 handles one request at a time per connection. HTTP/2 multiplexes many over one.

**10.** 200 × 0.1 = 20 busy on average (Little's Law). Allow extra for spikes.
