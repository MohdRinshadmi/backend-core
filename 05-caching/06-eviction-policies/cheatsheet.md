# Eviction Policies — Cheat Sheet

```ts
class Lru<K, V> {
  private m = new Map<K, V>();                        // oldest first
  constructor(private max: number) {}
  get(k: K) { const v = this.m.get(k); if (v !== undefined) { this.m.delete(k); this.m.set(k, v); } return v; }
  set(k: K, v: V) {
    this.m.delete(k); this.m.set(k, v);
    if (this.m.size > this.max) this.m.delete(this.m.keys().next().value!);
  }
}
```

```bash
CONFIG SET maxmemory 2gb
CONFIG SET maxmemory-policy allkeys-lfu
INFO stats      # evicted_keys, keyspace_hits, keyspace_misses
OBJECT FREQ key # with an LFU policy
```

| Purpose | Policy |
|---|---|
| Pure cache | `allkeys-lru` |
| Cache with lasting favourites, or scans | `allkeys-lfu` |
| Cache mixed with permanent keys | `volatile-lru`; better: two instances |
| Queue, locks, sessions | `noeviction` |
