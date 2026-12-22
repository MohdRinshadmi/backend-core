# Consistent Hashing — Cheat Sheet

```ts
class Ring {
  private points: { at: number; node: string }[] = [];
  constructor(nodes: string[], v = 150) {
    for (const n of nodes) for (let i = 0; i < v; i++) this.points.push({ at: hash(`${n}#${i}`), node: n });
    this.points.sort((a, b) => a.at - b.at);
  }
  get(key: string) {
    const h = hash(key); let lo = 0, hi = this.points.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.points[m].at < h) lo = m + 1; else hi = m; }
    return this.points[lo % this.points.length].node;
  }
}
// rendezvous: one line
const owner = (key: string, nodes: string[]) => nodes.reduce((a, b) => (hash(a + "|" + key) > hash(b + "|" + key) ? a : b));
```

```nginx
upstream cache { hash $request_uri consistent; server c1; server c2; server c3; }
```
