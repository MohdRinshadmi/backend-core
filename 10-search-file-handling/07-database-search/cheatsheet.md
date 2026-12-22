# Search in Your Database — Cheat Sheet

```sql
-- search with weights, filter and a fixed order
SELECT id, title, ts_rank_cd(search, q) AS rank
FROM products, websearch_to_tsquery('english', $1) AS q
WHERE search @@ q AND tenant_id = $2
ORDER BY rank DESC, id LIMIT 20;

-- excerpt only for the rows displayed
SELECT ts_headline('english', body, q, 'StartSel=' || chr(2) || ', StopSel=' || chr(3) || ', MaxWords=20, MinWords=10') FROM …;

-- unfinished last word (words cleaned first!)
SELECT … WHERE search @@ to_tsquery('english', 'phone & ca:*');

-- typing errors
SELECT title FROM products WHERE title % $1 ORDER BY similarity(title, $1) DESC LIMIT 5;
```

```ts
const words = input.match(/[\p{L}\p{N}]+/gu) ?? [];
const fts5 = words.map((w) => `"${w}"`).join(" ") + "*";        // SQLite
const html = escapeHtml(s).replaceAll("\x02", "<mark>").replaceAll("\x03", "</mark>");
```

| Function | Input |
|---|---|
| `to_tsquery` | Its own syntax, reports errors |
| `plainto_tsquery` | Words, all must occur |
| `phraseto_tsquery` | Words next to each other |
| `websearch_to_tsquery` | As in a search engine, never an error |
