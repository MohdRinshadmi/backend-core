# Stampedes, Hot Keys and Other Failures — Cheat Sheet

```ts
const flights = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = flights.get(key) as Promise<T> | undefined;
  if (!p) flights.set(key, (p = load().finally(() => flights.delete(key))));
  return p;
}
```

```ts
const jitter = (ms: number) => ms * (0.9 + Math.random() * 0.2);
const refreshEarly = (expiry: number, delta: number, beta = 1) => Date.now() - delta * beta * Math.log(Math.random()) >= expiry;
const copy = `hot:${Math.floor(Math.random() * 10)}`;       // ten copies of one key
```

| Bloom filter | Bits per item | Hashes | Wrong "perhaps" |
|---|---|---|---|
| small | 5 | 3 | about 9% |
| usual | 10 | 7 | about 1% |
| large | 15 | 10 | about 0.1% |

**Cold start:** limit traffic → warm the top keys → limit database concurrency → raise step by step
