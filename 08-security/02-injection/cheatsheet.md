# Injection — Cheat Sheet

```ts
// PostgreSQL
await pool.query("SELECT * FROM orders WHERE owner = $1 AND id = ANY($2)", [userId, ids]);

// LIKE: escape wildcards
const like = (s: string) => s.replace(/[\\%_]/g, "\\$&");
await pool.query("SELECT * FROM products WHERE name ILIKE $1", [`%${like(term)}%`]);

// Sorting
const columns = { name: "name", price: "price" } as const;
if (!Object.hasOwn(columns, sort)) throw new BadRequest();
const direction = dir === "desc" ? "DESC" : "ASC";

// Programs
execFile("git", ["log", "--max-count=10", "--end-of-options", branch]);
```

```sql
-- the role of the application
REVOKE ALL ON SCHEMA public FROM app;
GRANT USAGE ON SCHEMA public TO app;
GRANT SELECT, INSERT, UPDATE ON orders, products TO app;
ALTER ROLE app SET statement_timeout = '5s';
```

| Search for in reviews | |
|---|---|
| `` query(` ``, `raw(`, `unsafe(`, `$where` | Assembled queries |
| `exec(`, `shell: true` | Shell |
| `eval(`, `new Function(`, `vm.` | Code from data |
