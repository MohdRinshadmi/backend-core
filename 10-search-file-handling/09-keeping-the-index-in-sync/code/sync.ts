/**
 * A database and a search index that must say the same: lost writes, wrong order, deletes,
 * a rebuild while writing goes on, and a comparison that finds what is wrong nevertheless.
 * Run: npx tsx 10-search-file-handling/09-keeping-the-index-in-sync/code/sync.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

class Crash extends Error {}
let seed = 5;
const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;

// ── The index: accepts a write only if its version is newer (external versioning) ──
type Entry = { title: string | null; version: number }; // null: deleted, but the version is remembered
class SearchIndex {
  entries = new Map<number, Entry>();
  refused = 0;
  write(id: number, title: string | null, version: number, check = true) {
    if (check && (this.entries.get(id)?.version ?? 0) >= version) { this.refused++; return; }
    this.entries.set(id, { title, version });
  }
  visible() { return new Map([...this.entries].filter(([, e]) => e.title !== null).map(([id, e]) => [id, e.title!])); }
}

// ── The database: the truth. Every change also writes a line into the outbox ──
class Database {
  db = new DatabaseSync(":memory:");
  constructor() {
    this.db.exec(`CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT, version INT NOT NULL, deleted INT NOT NULL DEFAULT 0);
                  CREATE TABLE outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, product INT NOT NULL)`);
  }
  save(id: number, title: string | null) {
    this.db.exec("BEGIN");
    this.db.prepare(`INSERT INTO products VALUES (?1, ?2, 1, ?3) ON CONFLICT (id) DO UPDATE SET title = ?2, deleted = ?3, version = version + 1`).run(id, title, title === null ? 1 : 0);
    this.db.prepare("INSERT INTO outbox (product) VALUES (?)").run(id); // only "something has changed", not what
    this.db.exec("COMMIT");
  }
  read(id: number) { return this.db.prepare("SELECT title, version FROM products WHERE id = ?").get(id) as { title: string | null; version: number }; }
  outbox() { return this.db.prepare("SELECT seq, product FROM outbox ORDER BY seq").all() as { seq: number; product: number }[]; }
  done(seq: number) { this.db.prepare("DELETE FROM outbox WHERE seq = ?").run(seq); }
  page(after: number, size: number) { return this.db.prepare("SELECT id, title, version FROM products WHERE id > ? ORDER BY id LIMIT ?").all(after, size) as { id: number; title: string | null; version: number }[]; }
  live() { return new Map((this.db.prepare("SELECT id, title FROM products WHERE deleted = 0").all() as { id: number; title: string }[]).map((r) => [r.id, r.title])); }
}
const differences = (truth: Map<number, string>, index: Map<number, string>) => [...new Set([...truth.keys(), ...index.keys()])].filter((id) => truth.get(id) !== index.get(id));

// 1. Writing to both, one after the other. Every 50th time the process dies in between
{
  const db = new Database(), index = new SearchIndex();
  for (let i = 1; i <= 1000; i++) { db.save(i, `product ${i}`); if (i % 50) index.write(i, `product ${i}`, 1); }
  const wrong = differences(db.live(), index.visible()).length;
  console.log(`write to both:      ${wrong} of 1,000 products cannot be found, and nobody notices`);
  assert.equal(wrong, 20);
}

// 2. Two changes shortly after one another, two workers: the older one arrives last
{
  const arrivals = [{ title: "Jacket, 49 €", version: 2 }, { title: "Jacket, 99 €", version: 1 }];
  const [careless, careful] = [new SearchIndex(), new SearchIndex()];
  for (const a of arrivals) { careless.write(1, a.title, a.version, false); careful.write(1, a.title, a.version); }
  console.log(`\nwrong order:        without version "${careless.entries.get(1)!.title}" for ever, with version "${careful.entries.get(1)!.title}"`);
  assert.equal(careful.entries.get(1)!.title, "Jacket, 49 €");
  // deleting is a write as well. Otherwise the late change brings the product back to life
  careful.write(1, null, 3);
  careful.write(1, "Jacket, 49 €", 2);
  assert.equal(careful.visible().size, 0);
  console.log("deleted, then an old change arrives: stays deleted, as the version is remembered");
}

// ── The worker: read the CURRENT row and write it. It does not matter which line of the outbox caused that ──
function relay(db: Database, targets: SearchIndex[], crash: () => void = () => {}) {
  const lines = db.outbox().sort(() => random(3) - 1); // several workers: any order
  for (const { seq, product } of lines) {
    const row = db.read(product);
    crash();
    for (const t of targets) t.write(product, row.title, row.version);
    crash();
    db.done(seq);
  }
}

// 3. 3,000 random changes, a crash in one of ten steps, any order
{
  const db = new Database(), index = new SearchIndex();
  let crashes = 0;
  const maybe = () => { if (random(10) === 0) { crashes++; throw new Crash(); } };
  const run = () => { try { relay(db, [index], maybe); } catch (e) { if (!(e instanceof Crash)) throw e; } };
  for (let i = 0; i < 3000; i++) { const id = 1 + random(200); db.save(id, random(5) ? `v${i}` : null); if (i % 20 === 0) run(); }
  while (db.outbox().length) run();
  console.log(`\noutbox and version: 3,000 changes, ${crashes} crashes, ${index.refused} repeated writes refused, differences: ${differences(db.live(), index.visible()).length}`);
  assert.ok(crashes > 100);
  assert.deepEqual(differences(db.live(), index.visible()), []);
}

// 4. A new index (other mapping) while writing goes on. Searches use an alias and notice nothing
{
  const db = new Database();
  for (let i = 1; i <= 1000; i++) db.save(i, `product ${i}`);
  const v1 = new SearchIndex(), v2 = new SearchIndex();
  relay(db, [v1]);
  let alias = v1, worstCase = Infinity;
  const build = (writeToBoth: boolean, target: SearchIndex) => {
    for (let after = 0, page = db.page(0, 100); page.length; page = db.page(after, 100)) {
      for (let k = 0; k < 10; k++) db.save(1 + random(1000), random(5) ? `changed ${random(1e6)}` : null); // customers do not wait for us
      relay(db, writeToBoth ? [v1, target] : [v1]);
      for (const r of page) target.write(r.id, r.title, r.version); // the page is already slightly out of date
      after = page.at(-1)!.id;
      worstCase = Math.min(worstCase, alias.visible().size);
    }
  };
  const naive = new SearchIndex();
  build(false, naive);
  const missed = differences(db.live(), naive.visible()).length;
  build(true, v2);
  assert.deepEqual(differences(db.live(), v2.visible()), []);
  alias = v2; // one atomic step
  console.log(`\nrebuild while writing: only copied: ${missed} products out of date. New writes to both and then copied: ${differences(db.live(), alias.visible()).length}`);
  console.log(`the search always had at least ${worstCase} products to offer`);
  assert.ok(missed > 0 && worstCase > 900);
}

// 5. Trust is good: compare regularly
{
  const db = new Database(), index = new SearchIndex();
  for (let i = 1; i <= 5000; i++) { db.save(i, `product ${i}`); index.write(i, `product ${i}`, 1); }
  index.entries.delete(17); // somebody has tidied up by hand
  index.entries.set(4711, { title: "old name", version: 0 });
  index.entries.set(9999, { title: "ghost", version: 1 });
  const found = differences(db.live(), index.visible());
  for (const id of found) { const row = db.read(id); index.write(id, row?.title ?? null, row?.version ?? 2); }
  console.log(`\ncomparison of 5,000 products: ${found.length} differences (${found.join(", ")}), after repair ${differences(db.live(), index.visible()).length}`);
  assert.deepEqual(found, [17, 4711, 9999]);
  assert.deepEqual(differences(db.live(), index.visible()), []);
}
