# Topic 04 — HTTP Request Lifecycle

> Knowing every stage between "press Enter" and "see the result" tells you where time goes and where failures come from.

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

Ordering at a **restaurant** you have never visited:

1. Look up the address (**DNS**).
2. Travel there and get a nod at the door (**TCP**).
3. Check it is really the right restaurant and take a private table (**TLS**).
4. The host seats you with a free waiter (**load balancer**).
5. The waiter checks your booking, then your order (**middleware, validation**).
6. The kitchen cooks (**business logic**) using the pantry (**database**).
7. The plate comes back.

If dinner is slow, "cook faster" is only one possible fix. You may have spent most of the time travelling.

## The full path

```
1 DNS ─► 2 TCP ─► 3 TLS ─► 4 CDN ─► 5 Load balancer ─► 6 Reverse proxy ─►
7 App server: accept ─► parse ─► middleware ─► route ─► validate ─► logic ─► DB/cache ─► serialize ─►
8 Response travels back ─► 9 Client parses ─► 10 Connection returns to the pool
```

| Stage | Typical cost | What goes wrong |
|---|---|---|
| DNS | 0 cached, 20–120 ms cold | Stale record after a migration, resolver outage |
| TCP | 1 round trip | Refused (nothing listening), timeout (firewall drops packets) |
| TLS | 1 round trip (1.3) | Expired certificate, wrong hostname |
| Proxy | under 1 ms | 502 backend sent nonsense, 504 backend too slow |
| App | a few ms | Blocked event loop, exhausted pool |
| Database | 1 ms to seconds | Missing index, lock waits |
| Transfer | size ÷ bandwidth | Uncompressed or oversized payloads |

These are orders of magnitude, not promises. Measure your own system.

Distance sets a floor. Light in fibre covers about 200 km per millisecond, so a 12,000 km path costs at least 120 ms per round trip. Three round trips of setup is 360 ms before your code runs. CDNs and connection reuse exist because of this.

## Inside the app server

A request is a pipeline of steps, each of which may answer early:

```ts
import http from "node:http";
import { randomUUID } from "node:crypto";

type Ctx = { req: http.IncomingMessage; res: http.ServerResponse; state: Record<string, unknown> };
type Middleware = (ctx: Ctx, next: () => Promise<void>) => Promise<void>;

const compose = (stack: Middleware[]) => (ctx: Ctx) => {
  const run = (i: number): Promise<void> =>
    i < stack.length ? stack[i](ctx, () => run(i + 1)) : Promise.resolve();
  return run(0);
};

const requestId: Middleware = async (ctx, next) => {
  ctx.state.id = randomUUID();
  ctx.res.setHeader("X-Request-Id", String(ctx.state.id));
  await next();
};
const errors: Middleware = async (ctx, next) => {
  try { await next(); }
  catch (e) {
    console.error(ctx.state.id, e);                         // detail goes to the log
    if (!ctx.res.headersSent) ctx.res.writeHead(500).end('{"error":"internal"}'); // not to the client
  }
};
const auth: Middleware = async (ctx, next) => {
  if (!ctx.req.headers.authorization) return void ctx.res.writeHead(401).end();  // early exit
  await next();
};
const handler: Middleware = async (ctx) => void ctx.res.end("hello");

const app = compose([requestId, errors, auth, handler]);
http.createServer((req, res) => app({ req, res, state: {} })).listen(3000);
```

**Order matters.** Request ID first so every log line has it. Error handling wraps everything after it. Cheap rejections (rate limit, auth) run before expensive work (body parsing, database).

## See where the time goes

```bash
curl -o /dev/null -s -w 'dns %{time_namelookup}\ntcp %{time_connect}\ntls %{time_appconnect}\nttfb %{time_starttransfer}\ntotal %{time_total}\n' https://example.com
```

The numbers are cumulative. `ttfb − tls` is roughly one round trip plus server time. `total − ttfb` is download time.

## In production

- **Timeouts at every hop**, each shorter than the one outside it. If the proxy gives up at 30 s while the app runs for 60 s, the app does work nobody will receive.
- **Client disconnects.** Listen for `res.on("close")` and cancel the work with an `AbortSignal`.
- **Trace ID.** Pass one ID through every service so a single request can be followed (Module 12).

## Common mistakes

- Optimising a 5 ms handler when 400 ms goes to connection setup.
- No timeout on outbound calls. One slow dependency then holds every request open.
- Writing headers twice after an early return is missed (`ERR_HTTP_HEADERS_SENT`).

## Advantages and disadvantages

**Advantages**

- Knowing the stages turns "it's slow" into a question you can measure.
- Each stage can be optimised or cached separately.

**Disadvantages**

- Many stages mean many places to fail, and each has its own timeout.
- Most stages are outside your code, so you need network tools as well as a debugger.

## When to use it, and when not

**Use it when**

- Use this model every time you debug latency, a timeout, or a 5xx error.

**Avoid it when**

- For a bug inside one function, go straight to the code. The network is not involved.

## Interview questions

**"Connection refused" versus "connection timed out"?** Refused: the host answered that nothing listens on that port. Timed out: no answer at all, usually a firewall or a wrong address.

**502, 503 or 504?** 502: the proxy got an invalid response. 503: nothing available to serve it. 504: the backend took too long.

## Exercises

1. Run the curl timing command against a nearby and a faraway site. Which stages grow?
2. Add a timing middleware that logs duration. Where in the stack must it go?

<details><summary>Answers</summary>

1. TCP, TLS and TTFB grow with distance because each needs round trips.
2. First, so it wraps everything, including auth failures and errors.
</details>

## Summary

A request passes through DNS, TCP, TLS, proxies, your middleware, your handler and your database, and the response comes back the same way. Distance and round trips often cost more than your code. Inside the app, the order of middleware decides what is logged, protected and rejected early.

## Quiz

1. Which stage turns a hostname into an IP address?
2. What does TTFB measure?
3. Which comes first in middleware: auth or body parsing?
4. What does 504 mean?
5. Why does a CDN speed up even uncached requests?

<details><summary>Quiz answers</summary>

1. DNS.
2. The time until the first byte of the response arrives.
3. Auth, so you reject cheaply before reading a large body.
4. A proxy waited too long for the server behind it.
5. The TCP and TLS handshakes happen with a nearby edge.

</details>

## Runnable code

- [code/lifecycle.ts](code/lifecycle.ts): Middleware run as an onion with early exit and error handling, then the timing of a new connection compared with a reused one

---

← [HTTP Methods](../03-http-methods/) · [HTTP Status Codes](../05-status-codes/) →
