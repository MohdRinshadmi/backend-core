/**
 * Offset vs keyset pagination on 300,000 rows of real SQL (SQLite).
 * Run: npx tsx 03-api-development/03-pagination-and-filtering/code/keyset.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE posts (id INTEGER PRIMARY KEY, created_at INTEGER, title TEXT)");
db.exec("BEGIN");
const ins = db.prepare("INSERT INTO posts (id, created_at, title) VALUES (?, ?, ?)");
const N = 300_000;
for (let i = 1; i <= N; i++) ins.run(i, Math.floor(i / 7), `post ${i}`); // 7 posts share each timestamp
db.exec("COMMIT");
db.exec("CREATE INDEX posts_feed ON posts (created_at DESC, id DESC)");

type Row = { id: number; created_at: number };
const encode = (r: Row) => Buffer.from(JSON.stringify([r.created_at, r.id])).toString("base64url");
function decode(c: string): [number, number] {
  const v = JSON.parse(Buffer.from(c, "base64url").toString());
  if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isInteger)) throw new Error("invalid cursor");
  return v as [number, number];
}

const firstQ = db.prepare("SELECT id, created_at FROM posts ORDER BY created_at DESC, id DESC LIMIT ?");
const nextQ = db.prepare("SELECT id, created_at FROM posts WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT ?");
function page(limit: number, cursor?: string) {
  const rows = (cursor ? nextQ.all(...decode(cursor), limit + 1) : firstQ.all(limit + 1)) as Row[];
  const data = rows.slice(0, limit);
  return { data, next_cursor: rows.length > limit ? encode(data[data.length - 1]) : null };
}

// Correctness: walk everything, even with ties at page boundaries
const seen = new Set<number>();
let cursor: string | undefined;
do {
  const p = page(1000, cursor);
  p.data.forEach((r) => seen.add(r.id));
  cursor = p.next_cursor ?? undefined;
} while (cursor);
assert.equal(seen.size, N);

// Speed at depth
const offsetQ = db.prepare("SELECT id, created_at FROM posts ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET ?");
const time = (f: () => unknown, n = 20) => { const t = performance.now(); for (let i = 0; i < n; i++) f(); return (performance.now() - t) / n; };
for (const depth of [0, 10_000, 290_000]) {
  const at = offsetQ.all(depth)[0] as Row;
  const c = encode({ created_at: at.created_at, id: at.id + 1 });
  assert.deepEqual(page(20, c).data, offsetQ.all(depth)); // same page either way
  console.log(`depth ${String(depth).padStart(6)}: offset ${time(() => offsetQ.all(depth)).toFixed(3)} ms, keyset ${time(() => page(20, c)).toFixed(3)} ms`);
}
