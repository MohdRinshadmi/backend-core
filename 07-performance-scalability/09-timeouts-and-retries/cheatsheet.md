# Timeouts and Retries — Cheat Sheet

```ts
async function retry<T>(fn: (signal: AbortSignal) => Promise<T>, o = { attempts: 3, base: 100, cap: 2000, perTry: 1000, total: 4000 }) {
  const deadline = AbortSignal.timeout(o.total);
  for (let i = 0; ; i++) {
    try { return await fn(AbortSignal.any([deadline, AbortSignal.timeout(o.perTry)])); }
    catch (e) {
      if (i + 1 >= o.attempts || deadline.aborted || !isTemporary(e)) throw e;
      await sleep(Math.random() * Math.min(o.cap, o.base * 2 ** i), undefined, { signal: deadline });
    }
  }
}
```

```ts
new Pool({ connectionTimeoutMillis: 2000, statement_timeout: 5000, query_timeout: 6000, idle_in_transaction_session_timeout: 10_000 });
```

```nginx
proxy_connect_timeout 1s; proxy_read_timeout 8s; proxy_next_upstream_tries 1;
```
