# Elasticsearch — Cheat Sheet

```ts
import { Client } from "@elastic/elasticsearch";
const es = new Client({ node: process.env.ES_URL, auth: { apiKey: process.env.ES_KEY! } });

const r = await es.search({
  index: "products",
  query: { bool: {
    must: [{ multi_match: { query: text, fields: ["title^5", "body"], fuzziness: "AUTO" } }],
    filter: [{ term: { tenant: tenantId } }, { range: { price: { lte: 100 } } }],       // the tenant comes from the session
  } },
  aggs: { brands: { terms: { field: "brand", size: 20 } } },
  sort: [{ _score: { order: "desc" } }, { id: { order: "asc" } }],                      // a fixed order
  size: 20,
  ...(after ? { search_after: after } : {}),                                             // sort values of the last hit
});

const b = await es.bulk({ operations: docs.flatMap((d) => [{ index: { _index: "products", _id: d.id } }, d]) });
if (b.errors) log.error(b.items.filter((i) => i.index?.error));
```

| Question | Request |
|---|---|
| What becomes of my text? | `POST /products/_analyze {"field": "title", "text": "…"}` |
| Why this score? | `GET /products/_explain/42 {"query": …}` |
| Why so slow? | `"profile": true` |
| Is the cluster all right? | `GET /_cluster/health` · `GET /_cat/shards?v` |
