/**
 * Is the new ranking better? Measure it. Then search by meaning with vectors, combine both, and search faster but not exactly.
 * The vectors are made by hand with four "meanings", to show typical strengths and weaknesses. They prove nothing about real models,
 * whose vectors have hundreds of dimensions.
 * Run: npx tsx 10-search-file-handling/10-relevance-and-semantic-search/code/relevance.ts
 */
import assert from "node:assert/strict";

// ── The products. Vector: [footwear, warm, sport, electronics] ──────────
type Product = { id: string; title: string; vector: number[] };
const products: Product[] = [
  { id: "boots", title: "Winter boots with lining", vector: [0.9, 0.9, 0.1, 0] }, { id: "runners", title: "Running shoes", vector: [0.9, 0, 0.9, 0] },
  { id: "slippers", title: "Cosy felt slippers", vector: [0.8, 0.8, 0, 0] }, { id: "rack", title: "Shoe rack for warm rooms", vector: [0.25, 0.1, 0, 0] },
  { id: "heater", title: "Electric heater", vector: [0, 0.9, 0, 0.8] }, { id: "gps", title: "GPS watch X200", vector: [0, 0, 0.8, 0.9] },
  { id: "x210", title: "GPS watch X210", vector: [0, 0, 0.8, 0.85] }, { id: "x300", title: "GPS watch X300", vector: [0, 0, 0.8, 0.8] }, // to a model, nearly the same as the X200
  { id: "strap", title: "Strap for the watch X200", vector: [0, 0, 0.6, 0.3] }, { id: "jacket", title: "Warm jacket", vector: [0, 0.95, 0.2, 0] },
];
/** What the model would say about a query. */
const QUERY_VECTORS: Record<string, number[]> = { "warm shoes": [0.9, 0.9, 0, 0], "X200": [0, 0, 0.5, 0.5], "running shoes": [0.9, 0, 0.9, 0] };

const words = (s: string) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((w) => w.replace(/s$/, ""));
function keyword(query: string): string[] {
  const q = words(query), score = (p: Product) => q.reduce((sum, w) => { const n = products.filter((x) => words(x.title).includes(w)).length; return sum + (words(p.title).includes(w) ? Math.log(1 + products.length / n) : 0); }, 0);
  return products.map((p) => ({ id: p.id, s: score(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1)).map((x) => x.id);
}
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
const cosine = (a: number[], b: number[]) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));
const semantic = (query: string) => products.map((p) => ({ id: p.id, s: cosine(p.vector, QUERY_VECTORS[query]) })).sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1)).slice(0, 5).map((x) => x.id);
/** Reciprocal rank fusion: only places count, as the points of both methods cannot be compared. */
function fuse(...lists: string[][]) {
  const points = new Map<string, number>();
  for (const list of lists) list.forEach((id, i) => points.set(id, (points.get(id) ?? 0) + 1 / (60 + i + 1)));
  return [...points].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => id);
}

// ── Judgments: people have said how well a product fits (3 perfect … 0 not at all) ──
const judged: Record<string, Record<string, number>> = {
  "warm shoes": { boots: 3, slippers: 3, runners: 1 }, "X200": { gps: 3, strap: 1 }, "running shoes": { runners: 3, boots: 1 },
};
/** nDCG: good hits at the top count more. 1 is the best possible order. */
function ndcg(query: string, result: string[], k = 5) {
  const gain = (grades: number[]) => grades.slice(0, k).reduce((s, g, i) => s + (2 ** g - 1) / Math.log2(i + 2), 0);
  return gain(result.map((id) => judged[query][id] ?? 0)) / gain(Object.values(judged[query]).sort((a, b) => b - a));
}
assert.equal(ndcg("warm shoes", ["boots", "slippers", "runners"]), 1);
assert.ok(ndcg("warm shoes", ["runners", "slippers", "boots"]) < 0.85);

// 1. Words, meaning, and both
const hybrid = (q: string) => fuse(keyword(q), semantic(q));
const methods = { words: keyword, meaning: semantic, both: hybrid };
console.log("nDCG@5           " + Object.keys(judged).map((q) => q.padEnd(15)).join("") + "average");
const averages = Object.entries(methods).map(([name, method]) => {
  const values = Object.keys(judged).map((q) => ndcg(q, method(q))), mean = values.reduce((a, b) => a + b, 0) / values.length;
  console.log(name.padEnd(17) + values.map((v) => v.toFixed(2).padEnd(15)).join("") + mean.toFixed(2));
  return mean;
});
console.log(`\n"warm shoes"  words:   ${keyword("warm shoes").join(", ")}\n              meaning: ${semantic("warm shoes").slice(0, 3).join(", ")}`);
console.log(`"X200"        words:   ${keyword("X200").join(", ")}\n              meaning: ${semantic("X200").slice(0, 3).join(", ")}`);
assert.ok(!keyword("warm shoes").includes("slippers")); // no word in common
assert.equal(semantic("warm shoes")[0] === "boots" || semantic("warm shoes")[0] === "slippers", true);
assert.deepEqual(keyword("X200"), ["gps", "strap"]); // an exact number is a job for words
assert.ok(semantic("X200").indexOf("gps") > 0); // similar is not the same
assert.ok(averages[2] > averages[0] && averages[2] > averages[1]);

// 2. Click data lies: whatever is at the top gets clicked
{
  const look = [1, 0.5, 0.3, 0.2, 0.15]; // the share of people who look at this place at all
  const really = [0.1, 0.3, 0.1, 0.1, 0.1]; // how good the product in this place really is
  const clicks = look.map((l, i) => Math.round(1000 * l * really[i])), corrected = clicks.map((c, i) => Math.round(c / look[i]) / 10);
  console.log(`\nclicks by place ${clicks.join(", ")}   corrected by attention: ${corrected.map((c) => `${c}%`).join(", ")}`);
  assert.equal(corrected.indexOf(Math.max(...corrected)), 1);
}

// 3. Many vectors: look only into the nearest groups (the idea behind IVF)
{
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const DIM = 32, N = 20_000, GROUPS = 100;
  const unit = (v: number[]) => { const l = Math.sqrt(dot(v, v)); return v.map((x) => x / l); };
  const topics = Array.from({ length: 60 }, () => Array.from({ length: DIM }, () => random() - 0.5));
  const near = () => { const t = topics[Math.floor(random() * 60)]; return unit(t.map((x) => x + (random() - 0.5) * 1.2)); };
  const vectors = Array.from({ length: N }, near);
  const best = (from: number[], to: number[][], k: number) => to.map((v, i) => [i, dot(v, from)] as const).sort((a, b) => b[1] - a[1]).slice(0, k).map(([i]) => i);
  const centres = vectors.slice(0, GROUPS), groups: number[][] = Array.from({ length: GROUPS }, () => []);
  vectors.forEach((v, i) => groups[best(v, centres, 1)[0]].push(i));
  const queries = Array.from({ length: 50 }, near), exact = queries.map((q) => best(q, vectors, 10));
  console.log(`\n${N} vectors in ${GROUPS} groups      vectors compared   of the true top 10 found`);
  const recalls = [1, 5, 20, GROUPS].map((probes) => {
    let compared = 0, hit = 0;
    queries.forEach((q, i) => {
      const candidates = best(q, centres, probes).flatMap((g) => groups[g]);
      compared += candidates.length;
      const top = new Set(candidates.map((c) => [c, dot(vectors[c], q)] as const).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([c]) => c));
      hit += exact[i].filter((e) => top.has(e)).length;
    });
    const recall = hit / 500;
    console.log(`  looking into ${String(probes).padStart(3)} group${probes > 1 ? "s" : " "}`.padEnd(33) + `${String(Math.round(compared / 50)).padStart(8)}` + `${Math.round(recall * 100)}%`.padStart(22));
    return recall;
  });
  assert.ok(recalls[0] < recalls[1] && recalls[1] < recalls[2] && recalls[2] > 0.9);
  assert.equal(recalls[3], 1);
}
