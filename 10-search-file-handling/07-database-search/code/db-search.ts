/**
 * Full-text search in the database you already have: LIKE against FTS5, an index kept up to date by triggers,
 * queries from users, typing errors. SQLite stands in for Postgres. The ideas are the same, the syntax is not.
 * Run: npx tsx 10-search-file-handling/07-database-search/code/db-search.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec(`
  CREATE TABLE products (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, stock INT NOT NULL DEFAULT 1);
  CREATE VIRTUAL TABLE products_fts USING fts5(title, body, content='products', content_rowid='id', tokenize='porter unicode61 remove_diacritics 2');
  CREATE TRIGGER p_add AFTER INSERT ON products BEGIN INSERT INTO products_fts (rowid, title, body) VALUES (new.id, new.title, new.body); END;
  CREATE TRIGGER p_del AFTER DELETE ON products BEGIN INSERT INTO products_fts (products_fts, rowid, title, body) VALUES ('delete', old.id, old.title, old.body); END;
  CREATE TRIGGER p_upd AFTER UPDATE OF title, body ON products BEGIN
    INSERT INTO products_fts (products_fts, rowid, title, body) VALUES ('delete', old.id, old.title, old.body);
    INSERT INTO products_fts (rowid, title, body) VALUES (new.id, new.title, new.body); END;`);
const add = db.prepare("INSERT INTO products (title, body) VALUES (?, ?)");
for (const [title, body] of [
  ["Car charger", "Charges your phone in the car"],
  ["Scarf", "Warm wool scarf for winter"],
  ["Phone case", "Protects your phone. Not for use in cars"],
  ["Running shoes", "Light shoes for runners"],
  ["Café table", "Small round table for the balcony"],
  ["Toy", "Wooden toy that looks like a car, a car, and a car"],
]) add.run(title, body);

const titles = (sql: string, ...p: (string | number)[]) => (db.prepare(sql).all(...p) as { title: string }[]).map((r) => r.title);
const like = (q: string) => titles("SELECT title FROM products WHERE title LIKE ? OR body LIKE ? ORDER BY id", `%${q}%`, `%${q}%`);
const fts = (q: string, weights = "10.0, 1.0") => titles(`SELECT p.title FROM products_fts f JOIN products p ON p.id = f.rowid WHERE products_fts MATCH ? ORDER BY bm25(products_fts, ${weights}), p.id`, q);

// 1. LIKE looks for letters, full text for words
console.log("query     LIKE                                            full text, title counts 10 times");
for (const q of ["car", "run", "cafe"]) console.log(`${q.padEnd(9)} ${(like(q).join(", ") || "nothing").padEnd(47)} ${fts(q).join(", ")}`);
assert.ok(like("car").includes("Scarf") && !fts("car").includes("Scarf")); // s-car-f
assert.deepEqual([like("cafe"), fts("cafe")], [[], ["Café table"]]);
assert.equal(fts("car")[0], "Car charger"); // a hit in the title wins over many in the text
assert.equal(fts("car", "1.0, 1.0")[0], "Toy"); // …but only thanks to the weights

// 2. The index belongs to the transaction, so it is never out of date
db.exec("BEGIN; UPDATE products SET title = 'Vehicle charger', body = 'For on the road' WHERE id = 1");
const during = fts("vehicle");
db.exec("ROLLBACK");
console.log(`\nafter a rollback the index has gone back as well: vehicle → ${during.length} during, ${fts("vehicle").length} after`);
assert.deepEqual([during.length, fts("vehicle").length, fts("car")[0]], [1, 0, "Car charger"]);

// 3. What users type is not query syntax
{
  const raw = ['shoes"', "c++ -table", "title:", "NOT", "run*"];
  let broken = 0;
  for (const q of raw) { try { fts(q); } catch { broken++; } }
  /** Every word in quotes: then nothing is an operator. The last word may be unfinished. */
  const safe = (text: string) => { const words = text.match(/[\p{L}\p{N}]+/gu) ?? []; return words.length ? words.map((w) => `"${w}"`).join(" ") + "*" : null; };
  for (const q of raw) { const s = safe(q); if (s) assert.doesNotThrow(() => fts(s)); }
  console.log(`\npassed on directly: ${broken} of ${raw.length} inputs are a syntax error. In quotes: none`);
  console.log(`while typing "phone ca": ${fts(safe("phone ca")!).join(", ")}`);
  assert.equal(broken, 4);
  assert.deepEqual(fts(safe("phone ca")!).sort(), ["Car charger", "Phone case"]);
}

// 4. Typing errors: words are similar if they share many groups of three letters (like pg_trgm)
{
  const trigrams = (w: string) => { const s = `  ${w.toLowerCase()} `; return new Set(Array.from({ length: s.length - 2 }, (_, i) => s.slice(i, i + 3))); };
  const similarity = (a: string, b: string) => { const [x, y] = [trigrams(a), trigrams(b)]; const same = [...x].filter((t) => y.has(t)).length; return same / (x.size + y.size - same); };
  // products_fts knows only stems such as "charg". To suggest real words, a second index without a stemmer is needed
  db.exec(`CREATE VIRTUAL TABLE plain USING fts5(text, tokenize='unicode61'); INSERT INTO plain SELECT title || ' ' || body FROM products;
           CREATE VIRTUAL TABLE words USING fts5vocab(plain, row)`);
  const vocabulary = (db.prepare("SELECT term FROM words").all() as { term: string }[]).map((r) => r.term);
  const suggest = (w: string) => vocabulary.map((v) => ({ v, s: similarity(w, v) })).filter((x) => x.s >= 0.3).sort((a, b) => b.s - a.s || (a.v < b.v ? -1 : 1))[0];
  console.log("\ndid you mean?");
  for (const [typed, expected] of [["chargre", "charger"], ["baclony", "balcony"], ["shoos", "shoes"], ["zebra", undefined], ["xylophone", "phone"]] as const) {
    const s = suggest(typed);
    console.log(`  ${typed.padEnd(10)} → ${s ? `${s.v} (${s.s.toFixed(2)})` : "no idea"}`);
    assert.equal(s?.v, expected);
  }
  console.log("  the last one is nonsense: similar letters do not mean a similar word, so suggest, and never replace silently");
}

// 5. Excerpts with highlighting. The text comes from users, so first mark, then escape, then make HTML of it
{
  db.prepare("INSERT INTO products (title, body) VALUES (?, ?)").run("Umbrella", "<img src=x onerror=alert(1)> Keeps you dry. A very large umbrella that has room for two people and a dog, even in strong wind");
  const { s } = db.prepare("SELECT snippet(products_fts, 1, char(2), char(3), '…', 8) AS s FROM products_fts WHERE products_fts MATCH 'dog'").get() as { s: string };
  const html = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`).replaceAll("\x02", "<mark>").replaceAll("\x03", "</mark>");
  console.log(`\nexcerpt: ${html(s)}`);
  assert.match(html(s), /<mark>dog<\/mark>/);
  assert.ok(!html("<img \x02dog\x03>").includes("<img"));
}

// 6. Time, with 50,000 products
{
  db.exec(`BEGIN; WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 50000)
    INSERT INTO products (title, body) SELECT 'Article ' || i, 'A useful thing of colour c' || (i % 997) || ' for room r' || (i % 1009) FROM n; COMMIT`);
  const time = (fn: () => string[]) => { fn(); const t = performance.now(), n = fn().length; return { n, ms: performance.now() - t }; };
  const [a, b] = [time(() => titles("SELECT title FROM products WHERE body LIKE '%c500 %' ORDER BY id")), time(() => fts("c500"))];
  console.log(`\n50,000 products, ${b.n} hits:   LIKE ${a.ms.toFixed(1)} ms   full text ${b.ms.toFixed(1)} ms`);
  assert.equal(a.n, b.n);
  assert.ok(b.ms < a.ms);
}
