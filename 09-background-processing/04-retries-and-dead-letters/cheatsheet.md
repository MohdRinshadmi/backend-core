# Retries and Dead Letters — Cheat Sheet

```ts
class Permanent extends Error {}                                   // never retry
class Later extends Error { constructor(readonly seconds: number) { super("later"); } }   // does not count

async function callPartner(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  if (res.ok) return res;
  if (res.status === 429) throw new Later(Number(res.headers.get("retry-after")) || 60);
  if (res.status < 500 && res.status !== 408) throw new Permanent(`HTTP ${res.status}`);
  throw new Error(`HTTP ${res.status}`);                           // temporary
}
```

| Job | Give up after | Cap |
|---|---|---|
| Login code, "taxi is here" | 2 min | 10 s |
| Confirmation mail | 24 h | 1 h |
| Webhook to customers | 1–3 days | 6 h |
| Nightly report | before the next run | 10 min |

```sql
-- dead letters by cause
SELECT type, left(last_error, 80) AS cause, count(*), min(run_at), max(run_at)
FROM jobs WHERE state = 'dead' GROUP BY 1, 2 ORDER BY 3 DESC;

-- send back, 60 per minute
UPDATE jobs j SET state = 'ready', attempts = 0, run_at = now() + (n.i / 60) * interval '1 minute'
FROM (SELECT id, row_number() OVER (ORDER BY id) - 1 AS i FROM jobs
      WHERE state = 'dead' AND type = 'mail.confirm' AND last_error LIKE 'email missing%') n
WHERE j.id = n.id;
```
