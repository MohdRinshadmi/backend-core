/**
 * Coverage against mutation testing. Real V8 coverage (through node:inspector) of three test suites for one pricing
 * module, then a small mutation tester: change one operator at a time and see which suites notice.
 * Run: npx tsx 13-testing/10-coverage-and-mutation-testing/code/mutation.ts
 */
import assert from "node:assert/strict";
import { Session } from "node:inspector/promises";
import vm from "node:vm";

// ── The code under test, as plain JavaScript so V8 sees exactly this text (offsets match lines) ──
const SOURCE = `(() => {
function price(items, opts) {
  const { member = false, coupon = "", country = "US" } = opts || {};
  let subtotal = 0;
  for (const it of items) subtotal += it.price * it.qty;
  let discount = 0;
  if (member && subtotal >= 100) discount = subtotal * 0.1;
  if (coupon === "SAVE5" && subtotal - discount >= 20) discount += 5;
  const shipping = subtotal >= 50 || country === "GB" ? 0 : 4.99;
  return Math.round((subtotal - discount + shipping) * 100) / 100;
}
function canCheckout(user, items) {
  if (items.length === 0)
    return false;
  return user.verified && !user.banned;
}
return { price, canCheckout };
})()`;
type Item = { price: number; qty: number };
type Mod = { price: (items: Item[], opts?: { member?: boolean; coupon?: string; country?: string }) => number; canCheckout: (u: { verified: boolean; banned: boolean }, items: Item[]) => boolean };
const one = (price: number, qty = 1): Item[] => [{ price, qty }];
const ok = { verified: true, banned: false };

// ── Three suites. Every one of them passes on the real code ──
const suites: Record<string, (m: Mod) => void> = {
  "A. runs everything, checks nothing": (m) => {
    for (const opts of [{}, { member: true }, { coupon: "SAVE5" }, { country: "GB" }, undefined]) for (const p of [10, 60, 200]) assert.equal(typeof m.price(one(p), opts), "number");
    for (const items of [[], one(5)]) for (const u of [ok, { verified: false, banned: false }, { verified: true, banned: true }]) assert.equal(typeof m.canCheckout(u, items), "boolean");
  },
  "B. typical examples": (m) => {
    assert.equal(m.price(one(200), { member: true }), 180);
    assert.equal(m.price(one(10)), 14.99);
    assert.equal(m.price(one(30), { coupon: "SAVE5" }), 29.99);
    assert.equal(m.canCheckout(ok, one(5)), true);
    assert.equal(m.canCheckout({ verified: true, banned: true }, one(5)), false);
  },
  "C. examples plus boundaries": (m) => {
    suites["B. typical examples"](m);
    assert.equal(m.price(one(100), { member: true }), 90); // discount starts at exactly 100
    assert.equal(m.price(one(99), { member: true }), 99); // ...not at 99
    assert.equal(m.price(one(100)), 100); // non-members never get it
    assert.equal(m.price(one(20), { coupon: "SAVE5" }), 19.99); // coupon at exactly 20
    assert.equal(m.price(one(19), { coupon: "SAVE5" }), 23.99);
    assert.equal(m.price(one(30), { coupon: "SAVE10" }), 34.99); // unknown coupon does nothing
    assert.equal(m.price(one(200), { member: true, coupon: "SAVE5" }), 175);
    assert.equal(m.price(one(50)), 50); // free shipping at exactly 50
    assert.equal(m.price(one(10), { country: "GB" }), 10);
    assert.equal(m.price(one(10, 3)), 34.99); // quantity multiplies
    assert.equal(m.price([...one(10), ...one(15, 2)]), 44.99); // items add up
    assert.equal(m.price(one(0.1, 3)), 5.29); // rounded to cents
    assert.equal(m.canCheckout(ok, []), false);
    assert.equal(m.canCheckout({ verified: false, banned: false }, one(5)), false);
  },
};
const names = Object.keys(suites);
const load = (src: string, filename: string): Mod => vm.runInThisContext(src, { filename });
const passes = (m: Mod, suite: (m: Mod) => void) => { try { suite(m); return true; } catch { return false; } };
for (const n of names) assert.ok(passes(load(SOURCE, "check.js"), suites[n]), n);

// ── 1. Coverage, measured by V8 itself ──
type Range = { startOffset: number; endOffset: number; count: number };
const session = new Session();
session.connect();
await session.post("Profiler.enable");
await session.post("Profiler.startPreciseCoverage", { callCount: true, detailed: true });
const lines = SOURCE.split("\n");
const lineStart = lines.map((_, i) => lines.slice(0, i).join("\n").length + (i ? 1 : 0));
const codeLines = lines.map((l, i) => i).filter((i) => !["", "}", "(() => {", "})()"].includes(lines[i].trim()));
async function coverage(suiteName: string) {
  const file = `pricing-${names.indexOf(suiteName)}.js`;
  suites[suiteName](load(SOURCE, file));
  const { result } = await session.post("Profiler.takePreciseCoverage");
  const ranges: Range[] = result.find((s) => s.url.endsWith(file))!.functions.flatMap((f) => f.ranges);
  const countAt = (off: number) => ranges.filter((r) => r.startOffset <= off && off < r.endOffset).sort((a, b) => (a.endOffset - a.startOffset) - (b.endOffset - b.startOffset))[0].count;
  const covered = codeLines.filter((i) => countAt(lineStart[i] + lines[i].search(/\S/)) > 0);
  const neverRan = ranges.filter((r) => r.count === 0).map((r) => SOURCE.slice(r.startOffset, r.endOffset).trim().split("\n")[0]).filter((s) => s && s !== "}");
  return { lines: covered.length, of: codeLines.length, neverRan };
}
console.log("1. Line coverage from V8 (node:inspector precise coverage)");
const cov: Record<string, Awaited<ReturnType<typeof coverage>>> = {};
for (const n of names) {
  cov[n] = await coverage(n);
  const c = cov[n];
  console.log(`   ${n.padEnd(36)} ${String(Math.round((100 * c.lines) / c.of)).padStart(3)}% of lines${c.neverRan.length ? `   never ran: ${c.neverRan.map((s) => JSON.stringify(s)).join(", ")}` : ""}`);
}
await session.post("Profiler.stopPreciseCoverage");
session.disconnect();
assert.equal(cov[names[0]].lines, cov[names[0]].of); // 100% with no real assertions
assert.ok(cov[names[1]].lines < cov[names[1]].of); // B misses a line
assert.equal(cov[names[2]].lines, cov[names[2]].of);

// ── 2. Mutants: one small change each, the kind of slip a person makes ──
type Mutant = { at: number; from: string; to: string; src: string; line: number };
const swaps: Record<string, string[]> = {
  ">=": [">"], "<=": ["<"], ">": [">="], "<": ["<="], "===": ["!=="], "!==": ["==="], "&&": ["||"], "||": ["&&"],
  "+=": ["-="], "-=": ["+="], "+": ["-"], "-": ["+"], "*": ["/"], "/": ["*"], "!": [""], true: ["false"], false: ["true"],
};
const mutants: Mutant[] = [];
const add = (at: number, from: string, to: string) => mutants.push({ at, from, to, src: SOURCE.slice(0, at) + to + SOURCE.slice(at + from.length), line: SOURCE.slice(0, at).split("\n").length });
for (const m of SOURCE.matchAll(/=>|"[^"]*"|>=|<=|===|!==|&&|\|\||\+=|-=|[<>]|[+\-*/](?!=)|!(?!=)|\btrue\b|\bfalse\b/g)) {
  const tok = m[0];
  if (tok === "=>") continue;
  if (tok.startsWith('"')) add(m.index, tok, tok === '""' ? '"mutated"' : '""'); // string literal emptied (or filled)
  else for (const to of swaps[tok] ?? []) add(m.index, tok, to);
}
for (const m of SOURCE.matchAll(/if \((.+)\)/g)) { // whole conditions forced to true or false
  const at = m.index + 4;
  for (const to of ["true", "false"]) add(at, m[1], to);
}
const score: Record<string, { killed: number; survived: Mutant[] }> = {};
const t0 = performance.now();
for (const n of names) score[n] = { killed: 0, survived: [] };
mutants.forEach((mu, i) => {
  const mod = load(mu.src, `mutant-${i}.js`);
  for (const n of names) if (passes(mod, suites[n])) score[n].survived.push(mu); else score[n].killed++;
});
const ms = performance.now() - t0;
console.log(`\n2. Mutation testing: ${mutants.length} mutants (operators swapped, strings emptied, conditions forced true or false)`);
console.log("   suite                                line coverage   mutants killed");
for (const n of names) console.log(`   ${n.padEnd(36)} ${String(Math.round((100 * cov[n].lines) / cov[n].of)).padStart(8)}%      ${String(score[n].killed).padStart(3)} of ${mutants.length} (${Math.round((100 * score[n].killed) / mutants.length)}%)`);
const [A, B, C] = names.map((n) => score[n]);
assert.ok(A.killed < mutants.length * 0.15); // 100% coverage, almost nothing caught
assert.ok(B.killed > A.killed * 3); // lower coverage, far more caught
assert.ok(C.killed > B.killed && C.survived.length <= 5);

const q = (t: string) => (t.startsWith('"') ? t : `"${t}"`);
const show = (mu: Mutant) => `line ${String(mu.line).padStart(2)}  ${`${q(mu.from)} -> ${q(mu.to)}`.padEnd(20)} ${lines[mu.line - 1].trim()}`;
console.log(`\n   B survivors, a sample (each one is a test B is missing):`);
for (const mu of B.survived.filter((m) => !C.survived.includes(m)).slice(0, 6)) console.log(`     ${show(mu)}`);
console.log(`\n   C survivors, all ${C.survived.length}: check each one by hand`);
for (const mu of C.survived) console.log(`     ${show(mu)}`);
// Every C survivor is equivalent: no input can tell it from the real code. Prove it by brute force over a grid.
const real = load(SOURCE, "real.js");
const grid: [Item[], Parameters<Mod["price"]>[1]][] = [];
for (const p of [0, 0.1, 5, 19, 19.99, 20, 25, 49.99, 50, 99, 99.99, 100, 150, 200]) for (const qty of [1, 2, 3]) for (const opts of [undefined, {}, { member: true }, { member: false }, { coupon: "SAVE5" }, { coupon: "" }, { coupon: "mutated" }, { member: true, coupon: "SAVE5" }, { country: "GB" }, { country: "US" }, { country: "" }]) grid.push([one(p, qty), opts]);
const equivalent = C.survived.filter((mu) => { const mod = load(mu.src, "eq.js"); return grid.every(([items, o]) => mod.price(items, o) === real.price(items, o)); });
console.log(`   ${equivalent.length} of ${C.survived.length} give the same price as the real code on all ${grid.length} grid inputs: equivalent mutants, nothing to test`);
assert.equal(equivalent.length, C.survived.length);

// ── 3. What it costs ──
const runs = mutants.length * names.length;
console.log(`\n3. Cost: ${runs} suite runs took ${ms.toFixed(0)} ms here (tiny suites, no I/O)`);
const perLine = mutants.length / codeLines.length;
const service = { lines: 20_000, suiteMin: 4 }, pr = 40;
const full = service.lines * perLine * service.suiteMin;
console.log(`   model: ${perLine.toFixed(1)} mutants per line. A 20,000-line service with a ${service.suiteMin}-minute suite: ${Math.round(service.lines * perLine).toLocaleString("en")} mutants x ${service.suiteMin} min = ${Math.round(full / 60 / 24)} days`);
const covering = 0.03; // a mutant only needs the tests that run its line: say 3% of the suite
console.log(`   only the ${pr} lines a PR changed, and only the tests that cover each mutant (~${covering * 100}% of the suite): ${(pr * perLine * service.suiteMin * covering).toFixed(0)} min`);
assert.ok(full / 60 / 24 > 30 && pr * perLine * service.suiteMin * covering < 60);
