/**
 * Property-based testing from scratch: generators, a runner with seeds, and shrinking to the smallest failing input.
 * It finds bugs in a CSV encoder, an interval merger and a binary search that all pass their example tests.
 * Run: npx tsx 13-testing/09-property-based-testing/code/property.ts
 */
import assert from "node:assert/strict";

// ── A tiny property-testing library ──
type Rnd = () => number;
const rng = (seed: number): Rnd => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
type Arb<T> = { gen: (r: Rnd, size: number) => T; shrink: (v: T) => T[]; show?: (v: T) => string };
const int = (min: number, max: number): Arb<number> => ({
  gen: (r) => min + Math.floor(r() * (max - min + 1)),
  shrink: (v) => [...new Set([min, Math.trunc(v / 2), v - 1].filter((x) => x >= min && Math.abs(x) < Math.abs(v)))],
});
const array = <T>(item: Arb<T>, maxLen = 8): Arb<T[]> => ({
  gen: (r, size) => Array.from({ length: Math.floor(r() * Math.min(maxLen, size + 1)) }, () => item.gen(r, size)),
  shrink: (xs) => [
    ...xs.map((_, i) => [...xs.slice(0, i), ...xs.slice(i + 1)]), // drop one element
    ...xs.flatMap((x, i) => item.shrink(x).map((s) => [...xs.slice(0, i), s, ...xs.slice(i + 1)])), // shrink one element
  ],
});
const string = (alphabet: string, maxLen = 6): Arb<string> => {
  const chars = array(int(0, alphabet.length - 1), maxLen);
  const toIdx = (s: string) => [...s].map((c) => alphabet.indexOf(c));
  const toStr = (xs: number[]) => xs.map((i) => alphabet[i]).join("");
  return { gen: (r, size) => toStr(chars.gen(r, size)), shrink: (s) => chars.shrink(toIdx(s)).map(toStr) };
};
const map = <A, B>(a: Arb<A>, f: (x: A) => B, back: (y: B) => A): Arb<B> => ({ gen: (r, s) => f(a.gen(r, s)), shrink: (y) => a.shrink(back(y)).map(f) });
const pair = <A, B>(a: Arb<A>, b: Arb<B>): Arb<[A, B]> => ({
  gen: (r, s) => [a.gen(r, s), b.gen(r, s)],
  shrink: ([x, y]) => [...a.shrink(x).map((x2) => [x2, y] as [A, B]), ...b.shrink(y).map((y2) => [x, y2] as [A, B])],
});

function check<T>(arb: Arb<T>, property: (v: T) => boolean, { runs = 500, seed = 42, grow = true } = {}) {
  const r = rng(seed);
  const holds = (v: T) => { try { return property(v); } catch { return false; } };
  for (let run = 1; run <= runs; run++) {
    const value = arb.gen(r, grow ? Math.ceil((run / runs) * 20) : 20); // start small, grow
    if (holds(value)) continue;
    let smallest = value, steps = 0;
    for (let improved = true; improved; ) { // greedy shrinking: take the first smaller value that still fails
      improved = false;
      for (const candidate of arb.shrink(smallest)) if (!holds(candidate)) { smallest = candidate; steps++; improved = true; break; }
    }
    return { ok: false as const, run, seed, original: value, smallest, steps };
  }
  return { ok: true as const, runs };
}
const show = (v: unknown) => JSON.stringify(v);

// ── 1. CSV: decode(encode(row)) must give back the row ──
const encodeBuggy = (row: string[]) => row.map((f) => (f.includes(",") ? `"${f}"` : f)).join(",");
const encode = (row: string[]) => row.map((f) => (/[",\n]/.test(f) ? `"${f.replaceAll('"', '""')}"` : f)).join(",");
function decode(line: string): string[] {
  const out: string[] = []; let field = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) { if (c === '"' && line[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c; }
    else if (c === '"' && field === "") quoted = true;
    else if (c === ",") { out.push(field); field = ""; }
    else field += c;
  }
  return [...out, field];
}
const examples = [["a", "b"], ["Ann Lee", "London, UK"], ["x", "", "z"]]; // the tests someone wrote by hand
const rows = map(array(string('ab ,"', 5), 4), (xs) => (xs.length ? xs : ["a"]), (r) => r); // rows of 1+ fields from a nasty alphabet
const roundTrip = (enc: (r: string[]) => string) => (row: string[]) => show(decode(enc(row))) === show(row);
console.log("1. CSV round trip: decode(encode(row)) equals row");
console.log(`   3 example tests on the first version: ${examples.every(roundTrip(encodeBuggy)) ? "all pass" : "fail"}`);
const csv = check(rows, roundTrip(encodeBuggy));
assert.ok(!csv.ok);
console.log(`   property, seed ${csv.seed}: fails on run ${csv.run} with ${show(csv.original)}`);
console.log(`   shrunk in ${csv.steps} steps to ${show(csv.smallest)}  ->  encoded ${show(encodeBuggy(csv.smallest))}, decoded ${show(decode(encodeBuggy(csv.smallest)))}`);
const csvFixed = check(rows, roundTrip(encode), { runs: 2000 });
console.log(`   fixed encoder (quotes doubled, quotes and newlines quoted): ${csvFixed.ok ? `passes ${csvFixed.runs} runs` : "fails"}`);
assert.ok(csvFixed.ok && examples.every(roundTrip(encodeBuggy)));
assert.ok(show(csv.smallest).length <= 8); // something as small as ["\""]
const big = check(rows, roundTrip(encodeBuggy), { grow: false }); // no growing sizes: the first failure is a big row
assert.ok(!big.ok && show(big.original).length > show(big.smallest).length && show(big.smallest).length <= 8);
console.log(`   without growing sizes the first failure is ${show(big.original)}`);
console.log(`   shrinking took ${big.steps} steps to reach ${show(big.smallest)}`);

// ── 2. Merging intervals: three properties instead of expected outputs ──
type Iv = [number, number];
const mergeWith = (sort: (xs: Iv[]) => Iv[]) => (xs: Iv[]) => {
  const out: Iv[] = [];
  for (const [a, b] of sort(xs.map(([a, b]) => [a, b] as Iv))) { const last = out.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); }
  return out;
};
const mergeBuggy = mergeWith((xs) => xs.sort()); // default sort: compares "10,12" with "9,11" as strings
const merge = mergeWith((xs) => xs.sort((p, q) => p[0] - q[0]));
const interval = map(pair(int(0, 30), int(0, 30)), ([a, b]) => [Math.min(a, b), Math.max(a, b)] as Iv, ([a, b]): [number, number] => [a, b]);
const covered = (xs: Iv[]) => { const pts = new Set<number>(); for (const [a, b] of xs) for (let p = a; p <= b; p++) pts.add(p); return [...pts].sort((x, y) => x - y).join(); };
const properties = (fn: (xs: Iv[]) => Iv[]) => (xs: Iv[]) => {
  const out = fn(xs);
  const sortedAndApart = out.every((iv, i) => i === 0 || iv[0] > out[i - 1][1]); // sorted, no overlaps
  return sortedAndApart && covered(out) === covered(xs); // the same points, no more, no less
};
const ivExamples: [Iv[], Iv[]][] = [[[[1, 3], [2, 6], [8, 9]], [[1, 6], [8, 9]]], [[[5, 7], [1, 2]], [[1, 2], [5, 7]]], [[], []]];
console.log("\n2. Merging intervals: output sorted, no overlaps, same points covered");
console.log(`   3 example tests on the first version: ${ivExamples.every(([i, o]) => show(mergeBuggy(i)) === show(o)) ? "all pass" : "fail"}`);
const iv = check(array(interval, 6), properties(mergeBuggy));
assert.ok(!iv.ok);
console.log(`   property: fails on run ${iv.run} with ${show(iv.original)}`);
console.log(`   shrunk in ${iv.steps} steps to ${show(iv.smallest)}  ->  merged ${show(mergeBuggy(iv.smallest))}`);
console.log(`   the cause: [].sort() compares as strings, so "${[...iv.smallest].sort()[0]}" sorts before "${[...iv.smallest].sort()[1]}"`);
const ivFixed = check(array(interval, 6), properties(merge), { runs: 2000 });
console.log(`   fixed (sort by start, numerically): ${ivFixed.ok ? `passes ${ivFixed.runs} runs` : "fails"}`);
assert.ok(ivFixed.ok);
assert.ok(iv.smallest.length === 2 && iv.smallest.some(([a]) => a >= 10) && iv.smallest.some(([a]) => a < 10));

// ── 3. An oracle: a fast function must agree with a slow, obviously correct one ──
function searchBuggy(xs: number[], t: number) { let lo = 0, hi = xs.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (xs[mid] === t) return mid; if (xs[mid] < t) lo = mid + 1; else hi = mid; } return -1; }
function search(xs: number[], t: number) { let lo = 0, hi = xs.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (xs[mid] === t) return mid; if (xs[mid] < t) lo = mid + 1; else hi = mid; } return -1; }
const sortedSet = map(array(int(0, 50), 10), (xs) => [...new Set(xs)].sort((a, b) => a - b), (xs) => xs);
const agrees = (fn: typeof search) => ([xs, t]: [number[], number]) => (fn(xs, t) >= 0) === xs.includes(t) && (fn(xs, t) < 0 || xs[fn(xs, t)] === t);
const searchExamples: [number[], number, boolean][] = [[[1, 3, 5, 7, 9], 5, true], [[1, 3, 5, 7, 9], 4, false], [[2, 4, 6, 8], 2, true], [[], 1, false]];
console.log("\n3. Binary search against Array.includes as the oracle");
console.log(`   4 example tests on the first version: ${searchExamples.every(([xs, t, found]) => (searchBuggy(xs, t) >= 0) === found) ? "all pass" : "fail"}`);
const bs = check(pair(sortedSet, int(0, 50)), agrees(searchBuggy));
assert.ok(!bs.ok);
console.log(`   property: fails on run ${bs.run} with ${show(bs.original)}`);
console.log(`   shrunk in ${bs.steps} steps to ${show(bs.smallest)}  ->  search returns ${searchBuggy(...bs.smallest)}: the last element is never checked`);
const [[only], target] = bs.smallest;
const neighbours = agrees(searchBuggy)([[0], target]) && agrees(searchBuggy)([[only], 0]); // one part at a time: both pass
console.log(`   not [[0],0]: changing one part at a time gives [[0],${target}] or [[${only}],0], and both pass${neighbours ? "" : " (?)"}`);
const bsFixed = check(pair(sortedSet, int(0, 50)), agrees(search), { runs: 2000 });
console.log(`   fixed (hi = length): ${bsFixed.ok ? `passes ${bsFixed.runs} runs` : "fails"}`);
assert.ok(bsFixed.ok && bs.smallest[0].length === 1 && bs.smallest[0][0] === bs.smallest[1] && neighbours);

// ── 4. Same seed, same run: failures can be replayed ──
const again = check(rows, roundTrip(encodeBuggy), { seed: 42 });
assert.deepEqual(again, csv);
console.log(`\n4. Re-running with seed 42 gives the same failure on run ${again.ok ? "-" : again.run}: print the seed, replay the bug`);
