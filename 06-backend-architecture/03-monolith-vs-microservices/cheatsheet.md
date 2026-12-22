# Monolith vs Microservices — Cheat Sheet

| Sign | Points to |
|---|---|
| Merge conflicts and waiting for releases | Split by team |
| One endpoint needs 64 GB of memory | Split that part |
| Every feature touches four services | Merge, or redraw the borders |
| Two services share tables | Merge, or move the data |
| A chain of five synchronous calls | Events, or copies of data |

```
availability in a row     = a₁ × a₂ × … × aₙ
99.9%  = 43 min down per month      99.99% = 4.3 min
```

```js
// dependency-cruiser: a module may be used only through its index.ts
{ name: "public-face-only", severity: "error",
  from: { path: "^src/modules/([^/]+)/" },
  to:   { path: "^src/modules/([^/]+)/(?!index\\.ts)", pathNot: "^src/modules/$1/" } }
```
