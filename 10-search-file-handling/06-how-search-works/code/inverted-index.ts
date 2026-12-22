/**
 * A search engine from scratch: words, an inverted index, phrases, prefixes and the BM25 ranking.
 * Run: npx tsx 10-search-file-handling/06-how-search-works/code/inverted-index.ts
 */
import assert from "node:assert/strict";

// ── From text to words. Documents and queries must go through the same function ──
const STOP = new Set(["the", "a", "an", "and", "of", "for", "in", "with", "to", "is"]);
/** Much simpler than a real stemmer, which knows many more endings. */
const stem = (w: string) => w.replace(/(?<=\w{3})(ies)$/, "y").replace(/(?<=\w{3}[^s])s$/, "").replace(/(?<=\w{3})(ing|ed)$/, "").replace(/([bdgmnprt])\1$/, "$1");
function analyze(text: string): { term: string; position: number }[] {
  const words = text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.map((w, position) => ({ term: stem(w), position, stop: STOP.has(w) })).filter((w) => !w.stop);
}
console.log(`"The Runners' Cafés: running shoes" → ${analyze("The Runners' Cafés: running shoes").map((t) => t.term).join(", ")}`);
assert.deepEqual(analyze("The Runners' Cafés: running shoes").map((t) => t.term), ["runner", "cafe", "run", "shoe"]);
assert.deepEqual(analyze("run shoe"), analyze("Running SHOES"));

// ── The inverted index: word → where does it occur? ─────────────────────
class Index {
  private postings = new Map<string, Map<number, number[]>>(); // term → document → positions
  private lengths = new Map<number, number>();
  private total = 0;
  private sorted: string[] | null = null;
  touched = 0; // how many entries a search had to look at
  add(id: number, text: string) {
    const terms = analyze(text);
    for (const { term, position } of terms) {
      let docs = this.postings.get(term);
      if (!docs) { this.postings.set(term, (docs = new Map())); this.sorted = null; }
      const positions = docs.get(id);
      if (positions) positions.push(position); else docs.set(id, [position]);
    }
    this.lengths.set(id, terms.length);
    this.total += terms.length;
  }
  get terms() { return this.postings.size; }
  docs(term: string) { const d = this.postings.get(term) ?? new Map<number, number[]>(); this.touched += d.size; return d; }

  /** All words must occur. Start with the rarest one, then there is the least to do. */
  all(query: string): number[] {
    const lists = [...new Set(analyze(query).map((t) => t.term))].map((t) => this.postings.get(t) ?? new Map<number, number[]>()).sort((a, b) => a.size - b.size);
    if (!lists.length) return [];
    this.touched += lists[0].size;
    return [...lists[0].keys()].filter((id) => lists.every((l) => l.has(id)));
  }
  /** The words must stand one after another. This is what the positions are for. */
  phrase(query: string): number[] {
    const terms = analyze(query), [first] = terms;
    return this.all(query).filter((id) => this.postings.get(first.term)!.get(id)!.some((p) => terms.every((t) => this.postings.get(t.term)!.get(id)!.includes(p + t.position - first.position))));
  }
  /** Terms are sorted, so all with the same beginning stand side by side. */
  prefix(start: string): string[] {
    this.sorted ??= [...this.postings.keys()].sort();
    let low = 0, high = this.sorted.length;
    while (low < high) { const mid = (low + high) >> 1; if (this.sorted[mid] < start) low = mid + 1; else high = mid; }
    let end = low;
    while (end < this.sorted.length && this.sorted[end].startsWith(start)) end++;
    return this.sorted.slice(low, end);
  }
  /** BM25: rare words count more, repetition counts less and less, and long documents get no advantage. */
  search(query: string, k1 = 1.2, b = 0.75) {
    const scores = new Map<number, number>(), n = this.lengths.size, average = this.total / n;
    for (const term of new Set(analyze(query).map((t) => t.term))) {
      const docs = this.docs(term), idf = Math.log(1 + (n - docs.size + 0.5) / (docs.size + 0.5));
      for (const [id, positions] of docs) {
        const tf = positions.length, norm = 1 - b + (b * this.lengths.get(id)!) / average;
        scores.set(id, (scores.get(id) ?? 0) + (idf * tf * (k1 + 1)) / (tf + k1 * norm));
      }
    }
    return [...scores].map(([id, score]) => ({ id, score: Math.round(score * 1000) / 1000 })).sort((x, y) => y.score - x.score || x.id - y.id);
  }
}

// 1. Words, phrases, beginnings
const books = [
  "The history of running", "Running shoes for beginners", "Shoes: a history of fashion", "How to run a small café", "The running of a shoe shop",
  "Cooking for beginners", "A history of cooking", "Café culture in Vienna",
];
const index = new Index();
books.forEach((b, i) => index.add(i, b));
const show = (ids: number[]) => ids.map((i) => `"${books[i]}"`).join(", ") || "nothing";
console.log(`\nrun shoe (both words):   ${show(index.all("run shoe"))}`);
console.log(`"running shoes" (phrase): ${show(index.phrase("running shoes"))}`);
console.log(`cafe, without accent:    ${show(index.all("cafe"))}`);
console.log(`words with hi…, co…:     ${[...index.prefix("hi"), ...index.prefix("co")].join(", ")}`);
assert.deepEqual(index.all("run shoe"), [1, 4]);
assert.deepEqual(index.phrase("running shoes"), [1]); // in number 4 there are words in between
assert.deepEqual(index.all("cafe"), [3, 7]);
assert.deepEqual([index.prefix("hi"), index.prefix("co")], [["history"], ["cook"]]);

// 2. What BM25 finds important
{
  const i = new Index();
  const docs = [
    "guide guide guide guide guide guide guide guide", // repeats the common word
    "guide zanzibar", // has the rare word
    "zanzibar " + "filler ".repeat(60), // rare word, but lost in a long text
    ...Array.from({ length: 30 }, (_, n) => `guide number${n}`),
  ];
  docs.forEach((d, n) => i.add(n, d));
  const top = i.search("guide zanzibar").slice(0, 3);
  console.log(`\n"guide zanzibar": ${top.map((t) => `${["guide ×8", "guide zanzibar", "zanzibar in a long text"][t.id]} ${t.score}`).join("  >  ")}`);
  assert.deepEqual(top.map((t) => t.id), [1, 2, 0]);
  const once = new Index(), words = [1, 2, 4, 8, 16].map((n) => "cat ".repeat(n) + "dog ".repeat(16 - n)); // all equally long
  words.forEach((w, n) => once.add(n, w));
  const gain = once.search("cat").sort((a, b) => a.id - b.id).map((s) => s.score / once.search("cat").at(-1)!.score);
  console.log(`the word 1, 2, 4, 8, 16 times: score × ${gain.map((g) => g.toFixed(1)).join(", ")}`);
  assert.ok(gain[4] < 2.3); // 16 times as often, but not 16 times as good
}

// 3. Looking through everything, or looking it up
{
  let seed = 3;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const word = () => `w${Math.floor(20_000 * random() ** 3)}x`; // a few words are frequent, most are rare
  const texts = Array.from({ length: 20_000 }, () => Array.from({ length: 40 }, word).join(" "));
  const big = new Index();
  let t = performance.now();
  texts.forEach((x, i) => big.add(i, x));
  const build = performance.now() - t, query = "w9000x";
  t = performance.now();
  const scan = texts.flatMap((x, i) => (x.split(" ").includes(query) ? [i] : []));
  const scanMs = performance.now() - t;
  t = performance.now();
  const found = big.all(query);
  const indexMs = performance.now() - t;
  console.log(`\n20,000 documents, ${big.terms} different words, index built in ${Math.round(build)} ms`);
  console.log(`  looking through all texts: ${scanMs.toFixed(1)} ms   with the index: ${indexMs.toFixed(2)} ms, ${big.touched} entries looked at, ${found.length} hits`);
  assert.deepEqual(found, scan);
  assert.ok(found.length > 0 && big.touched === found.length && indexMs < scanMs);
}
