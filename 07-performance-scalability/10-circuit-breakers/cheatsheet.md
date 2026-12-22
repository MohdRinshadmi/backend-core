# Circuit Breakers and Bulkheads — Cheat Sheet

```ts
// cockatiel
import { circuitBreaker, bulkhead, retry, timeout, wrap, handleWhen, SamplingBreaker, ExponentialBackoff, TimeoutStrategy } from "cockatiel";
const temporary = handleWhen((e) => !(e instanceof HttpError && e.status < 500));
const policy = wrap(
  circuitBreaker(temporary, { halfOpenAfter: 30_000, breaker: new SamplingBreaker({ threshold: 0.5, duration: 10_000, minimumRps: 2 }) }),
  bulkhead(20, 0),
  retry(temporary, { maxAttempts: 2, backoff: new ExponentialBackoff() }),
  timeout(2000, TimeoutStrategy.Aggressive),
);
const data = await policy.execute(({ signal }) => fetch(url, { signal }));
```

```ts
class Bulkhead {
  private n = 0;
  constructor(private max: number) {}
  async run<T>(fn: () => Promise<T>) { if (this.n >= this.max) throw new Error("full"); this.n++; try { return await fn(); } finally { this.n--; } }
}
```

**Metrics:** state (0, 1, 2) · refused calls · places in use · duration of calls · use of the fallback
