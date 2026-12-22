/**
 * What Elasticsearch does with a query, rebuilt in small: text and keyword fields, bool queries, facets,
 * refresh, several shards, and why page 1,000 is expensive.
 * Run: npx tsx 10-search-file-handling/08-elasticsearch/code/mini-es.ts
 */
import assert from "node:assert/strict";

type Doc = { id: number; title: string; brand: string; price: number };
type Mapping = { [field: string]: "text" | "keyword" | "integer" };
type Query =
  | { match: { field: string; text: string } } | { term: { field: string; value: string } } | { range: { field: string; gte?: number; lte?: number } }
  | { bool: { must?: Query[]; filter?: Query[]; should?: Query[]; must_not?: Query[] } };

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** A shard is a complete small search engine with its own index and its own statistics. */
class Shard {
  private buffer: Doc[] = []; // written, but not searchable yet
  docs = new Map<number, Doc>();
  private index = new Map<string, Map<number, number>>(); // "field:term" → document → how often
  constructor(private mapping: Mapping) {}
  write(d: Doc) { this.buffer.push(d); }
  refresh() {
    for (const d of this.buffer.splice(0)) {
      this.docs.set(d.id, d);
      for (const [field, type] of Object.entries(this.mapping)) {
        const value = String(d[field as keyof Doc]);
        for (const term of type === "text" ? words(value) : [value]) { // text is taken apart, a keyword stays whole
          const key = `${field}:${term}`, list = this.index.get(key) ?? this.index.set(key, new Map()).get(key)!;
          list.set(d.id, (list.get(d.id) ?? 0) + 1);
        }
      }
    }
  }
  private term(field: string, term: string) { return this.index.get(`${field}:${term}`) ?? new Map<number, number>(); }
  /** Returns document → score. Filters answer only yes or no, so they need no score. */
  run(q: Query): Map<number, number> {
    if ("match" in q) {
      const scores = new Map<number, number>();
      for (const t of this.mapping[q.match.field] === "text" ? words(q.match.text) : [q.match.text]) {
        const list = this.term(q.match.field, t), idf = Math.log(1 + (this.docs.size - list.size + 0.5) / (list.size + 0.5));
        for (const [id, tf] of list) scores.set(id, (scores.get(id) ?? 0) + (idf * tf * 2.2) / (tf + 1.2));
      }
      return scores;
    }
    if ("term" in q) return new Map([...this.term(q.term.field, q.term.value).keys()].map((id) => [id, 1])); // not analysed!
    if ("range" in q) return new Map([...this.docs.values()].filter((d) => { const v = Number(d[q.range.field as keyof Doc]); return v >= (q.range.gte ?? -Infinity) && v <= (q.range.lte ?? Infinity); }).map((d) => [d.id, 1]));
    const { must = [], filter = [], should = [], must_not = [] } = q.bool;
    const [m, f, s, n] = [must, filter, should, must_not].map((list) => list.map((x) => this.run(x)));
    const out = new Map<number, number>();
    for (const id of this.docs.keys()) {
      if (![...m, ...f].every((r) => r.has(id)) || n.some((r) => r.has(id)) || (!m.length && !f.length && s.length && !s.some((r) => r.has(id)))) continue;
      out.set(id, [...m, ...s].reduce((sum, r) => sum + (r.get(id) ?? 0), 0));
    }
    return out;
  }
}
class Index {
  shards: Shard[];
  moved = 0; // hits that the shards had to send to the coordinating node
  constructor(mapping: Mapping, shards = 3) { this.shards = Array.from({ length: shards }, () => new Shard(mapping)); }
  write(d: Doc) { this.shards[d.id % this.shards.length].write(d); }
  refresh() { for (const s of this.shards) s.refresh(); }
  /** Each shard has to deliver its best from + size, because all of them could lie in one shard. */
  search(q: Query, { from = 0, size = 10, after }: { from?: number; size?: number; after?: { score: number; id: number } } = {}) {
    const behind = (h: { score: number; id: number }) => !after || h.score < after.score || (h.score === after.score && h.id > after.id);
    const order = (a: { score: number; id: number }, b: { score: number; id: number }) => b.score - a.score || a.id - b.id;
    let total = 0;
    const hits = this.shards.flatMap((s) => {
      const all = [...s.run(q)].map(([id, score]) => ({ id, score }));
      total += all.length;
      const best = all.filter(behind).sort(order).slice(0, from + size);
      this.moved += best.length;
      return best;
    }).sort(order).slice(from, from + size);
    return { total, hits, docs: hits.map((h) => this.shards[h.id % this.shards.length].docs.get(h.id)!) };
  }
  /** Facets: count the values among ALL hits, not only those on this page. */
  facet(q: Query, field: keyof Doc) {
    const n = new Map<string, number>();
    for (const s of this.shards) for (const id of s.run(q).keys()) { const v = String(s.docs.get(id)![field]); n.set(v, (n.get(v) ?? 0) + 1); }
    return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  }
}

const shop: Doc[] = [
  { id: 1, title: "Trail running shoes", brand: "New Balance", price: 120 }, { id: 2, title: "Road running shoes", brand: "Asics", price: 90 },
  { id: 3, title: "Leather shoes", brand: "New Balance", price: 150 }, { id: 4, title: "Running shirt", brand: "Asics", price: 30 },
  { id: 5, title: "Winter running shoes with spikes", brand: "Balance Bikes", price: 60 },
];
const index = new Index({ title: "text", brand: "keyword", price: "integer" });

// 1. Near real time: written is not yet findable
for (const d of shop) index.write(d);
const shoes: Query = { match: { field: "title", text: "shoes" } };
const before = index.search(shoes).total;
index.refresh(); // by default once a second
console.log(`just written: ${before} hits, after the refresh: ${index.search(shoes).total}`);
assert.deepEqual([before, index.search(shoes).total], [0, 4]);

// 2. text or keyword?
const wrong = new Index({ title: "text", brand: "text", price: "integer" });
for (const d of shop) wrong.write(d);
wrong.refresh();
const brand: Query = { term: { field: "brand", value: "New Balance" } }, loose: Query = { match: { field: "brand", text: "New Balance" } };
console.log(`\nbrand "New Balance"            hits`);
console.log(`  keyword, term                ${index.search(brand).total}`);
console.log(`  text, term                   ${wrong.search(brand).total}   the index has "new" and "balance", but nowhere "New Balance"`);
console.log(`  text, match                  ${wrong.search(loose).total}   also finds "Balance Bikes"`);
assert.deepEqual([index.search(brand).total, wrong.search(brand).total, wrong.search(loose).total], [2, 0, 3]);

// 3. A typical shop search: one scoring part, the rest are filters
const query: Query = { bool: { must: [{ match: { field: "title", text: "running shoes" } }], filter: [{ range: { field: "price", lte: 130 } }], must_not: [{ term: { field: "brand", value: "Balance Bikes" } }] } };
const r = index.search(query);
console.log(`\nrunning shoes up to 130, not from Balance Bikes: ${r.docs.map((d) => d.title).join(", ")}`);
console.log(`facet brand: ${index.facet(shoes, "brand").map(([b, n]) => `${b} (${n})`).join(", ")}`);
assert.deepEqual(new Set(r.docs.map((d) => d.id)), new Set([1, 2, 4])); // "match" means: one of the words is enough
assert.equal(r.docs.at(-1)!.title, "Running shirt");
assert.deepEqual(index.facet(shoes, "brand")[0], ["New Balance", 2]);

// 4. Deep pages
const big = new Index({ title: "text", brand: "keyword", price: "integer" }, 5);
for (let id = 0; id < 60_000; id++) big.write({ id, title: "thing", brand: "x", price: id });
big.refresh();
const things: Query = { match: { field: "title", text: "thing" } };
console.log("\n5 shards, 10 hits per page     hits moved between nodes");
const cost = (name: string, o: Parameters<Index["search"]>[1]) => { big.moved = 0; const x = big.search(things, o); console.log(`  ${name.padEnd(28)} ${big.moved}`); return { moved: big.moved, x }; };
const first = cost("page 1", { from: 0 }), deep = cost("page 1,000 with from", { from: 9990 });
const last = big.search(things, { from: 9980 }).hits.at(-1)!;
const cursor = cost("page 1,000 with search_after", { after: last });
assert.deepEqual([first.moved, deep.moved, cursor.moved], [50, 50_000, 50]);
assert.deepEqual(cursor.x.hits, deep.x.hits); // the same ten hits
