# Pagination, Filtering and Sorting — Cheat Sheet

```sql
-- first page
SELECT * FROM posts ORDER BY created_at DESC, id DESC LIMIT 21;
-- next page
SELECT * FROM posts WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 21;
-- index
CREATE INDEX ON posts (created_at DESC, id DESC);
-- filtered: the equality column comes first
CREATE INDEX ON posts (author_id, created_at DESC, id DESC);
```

```ts
const SORTS = { newest: "created_at DESC, id DESC", title: "title ASC, id ASC" } as const;
const order = SORTS[q.sort as keyof typeof SORTS] ?? SORTS.newest;       // never the raw text from the URL
const limit = Math.min(Math.max(Number(q.limit) || 20, 1), 100);
```

| Need | Use |
|---|---|
| Feed, export, public API | Cursor |
| Admin table with page numbers | Offset, with a maximum depth |
| Exact total | Separate, cached call |
| Rough total | Planner estimate |
