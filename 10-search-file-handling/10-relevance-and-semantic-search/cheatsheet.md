# Relevance and Semantic Search — Cheat Sheet

```ts
const dcg = (g: number[]) => g.reduce((s, x, i) => s + (2 ** x - 1) / Math.log2(i + 2), 0);
const ndcg = (result: number[], all: number[], k = 10) => dcg(result.slice(0, k)) / dcg([...all].sort((a, b) => b - a).slice(0, k));

function rrf(lists: string[][], k = 60) {
  const p = new Map<string, number>();
  for (const l of lists) l.forEach((id, i) => p.set(id, (p.get(id) ?? 0) + 1 / (k + i + 1)));
  return [...p].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
```

```sql
-- hybrid search in Postgres with pgvector
WITH w AS (SELECT id, row_number() OVER (ORDER BY ts_rank_cd(search, q) DESC) AS r
           FROM products, websearch_to_tsquery('english', $1) q WHERE search @@ q ORDER BY r LIMIT 50),
     v AS (SELECT id, row_number() OVER (ORDER BY d) AS r
           FROM (SELECT id, embedding <=> $2 AS d FROM products ORDER BY d LIMIT 50) n)
SELECT id, coalesce(1.0 / (60 + w.r), 0) + coalesce(1.0 / (60 + v.r), 0) AS points
FROM w FULL JOIN v USING (id) ORDER BY points DESC, id LIMIT 20;

SET hnsw.ef_search = 100;      -- larger: more accurate and slower (default 40)
```

| Number | Good sign |
|---|---|
| Searches without hits | < 5% |
| nDCG@10 | rises from version to version |
| Recall of the vector search | > 95% against exact |
| p95 | < 200 ms |
