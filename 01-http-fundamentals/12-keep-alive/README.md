# Topic 12 — Keep-Alive

> Keep-alive reuses one TCP connection for many requests, so you pay for the handshake once.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

Calling a friend with **ten questions**.

Without keep-alive you dial, wait for the ring, say hello, ask one question, and hang up. Ten times. With keep-alive you dial once and ask all ten.

HTTP/1.1 is a polite call: one question, wait for the answer, then the next. HTTP/2 is asking all ten at once and receiving the answers in any order.

## Why it exists

HTTP/1.0 opened and closed a connection per request. On a 100 ms link with TLS 1.3 that is about 200 ms of setup for every request. HTTP/1.1 made connections **persistent by default**.

```
Without:  [TCP][TLS][req 1]  [TCP][TLS][req 2]  [TCP][TLS][req 3]
With:     [TCP][TLS][req 1][req 2][req 3]
```

There is a second benefit. TCP starts slowly and speeds up as packets are acknowledged. A reused connection is already warm.

## How it works

- HTTP/1.1: persistent unless someone sends `Connection: close`.
- Reuse requires knowing exactly where each body ends, which is why `Content-Length` and chunked encoding matter.
- One HTTP/1.1 connection carries one request at a time. Browsers open around six per host to compensate.
- HTTP/2 uses a single connection with many interleaved streams and forbids the `Connection` header.

**Do not confuse it with TCP keep-alive**, which sends empty probes to detect a dead peer. Same name, different layer.

## Code

```ts
import http from "node:http";

// Server: how long to hold an idle connection
const server = http.createServer((_q, r) => r.end("ok"));
server.keepAliveTimeout = 65_000;   // longer than the load balancer's idle timeout
server.headersTimeout = 66_000;     // and a little longer again

// Client: a pool of reusable connections
const agent = new http.Agent({ keepAlive: true, maxSockets: 50 });
http.get("http://localhost:3000/", { agent }, (res) => res.resume());  // you must drain the body
```

Node's global agent has used keep-alive by default since version 19. `fetch` pools connections as well.

## The race that causes random 502s

Your load balancer holds idle connections for 60 s and Node closes them after 5 s (its default). Now and then the balancer sends a request at the moment Node closes the connection. The result is an occasional, unreproducible `502` or `ECONNRESET`.

**Rule: the upstream server's idle timeout must be longer than the proxy's.** Then the proxy is always the side that closes.

## In production

- Each idle connection costs memory and a file descriptor. Use shorter timeouts on servers that face the public directly.
- Long-lived connections defeat connection-level load balancing. New pods receive no traffic because the old connections never close. Set a maximum connection age or balance per request.
- Cached DNS has the same effect: a pooled connection keeps using the old IP after a failover.

## Common mistakes

- Creating a new `Agent` or HTTP client per request, which throws the pool away.
- Not consuming response bodies. The socket never returns to the pool, and the pool runs dry.

## Advantages and disadvantages

**Advantages**

- Removes one to three round trips from every request after the first.
- Fewer handshakes means less CPU on both sides.
- A warm TCP connection already sends at full speed.

**Disadvantages**

- Idle connections use memory and file descriptors.
- Long connections interfere with load balancing and DNS changes.
- Mismatched idle timeouts cause rare, confusing errors.

## When to use it, and when not

**Use it when**

- Nearly always, above all between a service and its database, cache and APIs.

**Avoid it when**

- A one-off script that makes a single request gains nothing.
- Servers facing millions of rarely active clients need short idle timeouts.

## Interview questions

**Does HTTP/2 make keep-alive irrelevant?** It makes it stronger. One persistent, multiplexed connection is the whole design.

**What is pipelining?** Sending several HTTP/1.1 requests without waiting. Responses must still arrive in order, so one slow response blocks the rest. Browsers gave up on it.

## Exercises

1. Run the benchmark. Then predict the gap for a server 100 ms away.
2. Use `curl -v URL URL` and find the line proving reuse.

<details><summary>Answers</summary>

1. Each fresh connection adds at least 100 ms for TCP, plus 100 ms for TLS 1.3.
2. `Re-using existing connection`.
</details>

## Summary

Keep-alive reuses one TCP connection for many requests. It is the default in HTTP/1.1 and the foundation of HTTP/2. Create one client or agent and share it, read every response body, and make the server's idle timeout longer than the proxy's.

## Quiz

1. Is keep-alive on by default in HTTP/1.1?
2. Which header ends it?
3. How many requests at once on one HTTP/1.1 connection?
4. Whose idle timeout should be longer, the app's or the load balancer's?
5. Is HTTP keep-alive the same as TCP keep-alive?

<details><summary>Quiz answers</summary>

1. Yes.
2. `Connection: close`.
3. One.
4. The app's.
5. No. TCP keep-alive only detects dead peers.

</details>

## Runnable code

- [code/keepalive-bench.ts](code/keepalive-bench.ts): Counts TCP connections and compares time with and without keep-alive

---

← [Sessions](../11-sessions/) · [Compression](../13-compression/) →
