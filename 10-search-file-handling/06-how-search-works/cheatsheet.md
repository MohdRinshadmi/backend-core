# How Search Works — Cheat Sheet

```ts
const index = new Map<string, Map<number, number>>();           // word → document → frequency
for (const t of analyze(text)) { const d = index.get(t) ?? new Map(); d.set(id, (d.get(id) ?? 0) + 1); index.set(t, d); }

const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));          // rare = high
const score = (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * length) / average));
```

| Word | Meaning |
|---|---|
| Term | A word after analysis |
| Posting list | The documents of a term |
| tf | Frequency in the document |
| df / idf | In how many documents / how rare |
| Analyser | Split + normalise |
| Recall / precision | Everything found / only fitting ones found |
