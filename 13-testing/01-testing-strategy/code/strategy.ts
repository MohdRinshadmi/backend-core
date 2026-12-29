/**
 * What a test suite buys you: three suite shapes against the same 400 bugs, and why tests should check
 * behavior rather than how the code is built.
 * Run: npx tsx 13-testing/01-testing-strategy/code/strategy.ts
 */
import assert from "node:assert/strict";

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── 1. Three suite shapes, the same 400 bugs ──
// The assumptions, written down. Change them and see what moves.
type Kind = "logic" | "wiring" | "contract" | "flow";
type Level = "unit" | "integration" | "e2e";
const levels: Record<Level, { seconds: number; reach: number; flaky: number; suspects: number; catches: Record<Kind, number> }> = {
  //            run time    share of the code one test runs   flaky   files to look at when red
  unit:        { seconds: 0.005, reach: 0.004, flaky: 0.000005, suspects: 1, catches: { logic: 0.9, wiring: 0.05, contract: 0.0, flow: 0.0 } },
  integration: { seconds: 0.25, reach: 0.03, flaky: 0.0001,  suspects: 6, catches: { logic: 0.6, wiring: 0.9, contract: 0.2, flow: 0.1 } },
  e2e:         { seconds: 9, reach: 0.15, flaky: 0.005, suspects: 40, catches: { logic: 0.3, wiring: 0.7, contract: 0.8, flow: 0.9 } },
};
const kinds: [Kind, number][] = [["logic", 0.55], ["wiring", 0.25], ["contract", 0.1], ["flow", 0.1]];
const bugs: Kind[] = Array.from({ length: 400 }, () => { let r = random(); for (const [k, w] of kinds) if ((r -= w) < 0) return k; return "flow"; });
const suites: [string, Record<Level, number>][] = [
  ["unit tests only", { unit: 1200, integration: 0, e2e: 0 }],
  ["pyramid", { unit: 900, integration: 150, e2e: 12 }],
  ["ice-cream cone", { unit: 80, integration: 40, e2e: 140 }],
];
console.log("1. The same 400 bugs, three test suites");
console.log("   suite              tests   run time   bugs caught   red for nothing   files to check when red");
const results = suites.map(([name, counts]) => {
  const order: Level[] = ["unit", "integration", "e2e"];
  let caught = 0, suspects = 0;
  for (const kind of bugs) {
    // A bug is caught at the cheapest level where at least one test runs that code and checks it
    const first = order.find((l) => { const p = levels[l].reach * levels[l].catches[kind]; for (let i = 0; i < counts[l]; i++) if (random() < p) return true; return false; });
    if (first) { caught++; suspects += levels[first].suspects; }
  }
  const tests = order.reduce((s, l) => s + counts[l], 0);
  const seconds = order.reduce((s, l) => s + counts[l] * levels[l].seconds, 0);
  const falseRed = 1 - order.reduce((p, l) => p * (1 - levels[l].flaky) ** counts[l], 1);
  console.log(`   ${name.padEnd(17)} ${String(tests).padStart(6)}   ${(seconds / 60).toFixed(1).padStart(5)} min   ${String(caught).padStart(6)} (${((caught / bugs.length) * 100).toFixed(0)}%)   ${(falseRed * 100).toFixed(1).padStart(9)}% of runs   ${(suspects / caught).toFixed(1).padStart(12)}`);
  return { name, caught, seconds, falseRed, suspects: suspects / caught };
});
const [unitOnly, pyramid, cone] = results;
assert.ok(pyramid.caught > unitOnly.caught && pyramid.caught >= cone.caught * 0.95); // catches as much as the cone...
assert.ok(pyramid.seconds * 5 < cone.seconds && pyramid.falseRed * 5 < cone.falseRed); // ...in a fraction of the time, rarely red for nothing
assert.ok(cone.suspects > pyramid.suspects * 3); // and when it is red, it says where

// ── 2. Test behavior, not the way the code is built ──
type Line = { price: number; qty: number };
const calls: string[] = []; // a "spy": records which internal helpers ran
function makeCart(version: "v1" | "v2 refactor" | "v3 bug") {
  const lineTotal = (l: Line) => (calls.push("lineTotal"), version === "v3 bug" ? l.price : l.price * l.qty); // v3 forgot the quantity
  const tax = (amount: number) => (calls.push("tax"), Math.round(amount * 0.2 * 100) / 100);
  return (lines: Line[]) => {
    if (version === "v2 refactor") { const sub = lines.reduce((s, l) => s + l.price * l.qty, 0); return sub + tax(sub); } // same result, no helper
    let sub = 0; for (const l of lines) sub += lineTotal(l); return sub + tax(sub); // v1 and v3: same helpers, same order
  };
}
const cases: [Line[], number][] = [
  [[], 0], [[{ price: 10, qty: 1 }], 12], [[{ price: 0.15, qty: 1 }, { price: 0.15, qty: 1 }, { price: 0.15, qty: 1 }], 0.54], [[{ price: 2.5, qty: 4 }], 12],
];
const behaviorTest = (total: (l: Line[]) => number) => cases.every(([lines, want]) => Math.abs(total(lines) - want) < 1e-9);
const implementationTest = (total: (l: Line[]) => number) => { calls.length = 0; total([{ price: 1, qty: 1 }, { price: 2, qty: 1 }]); return calls.join() === "lineTotal,lineTotal,tax"; };
console.log("\n2. Two tests for the same cart total, across a refactor and a real bug");
console.log("   version         behavior test (inputs -> total)   implementation test (which helpers ran)");
const verdict: Record<string, [boolean, boolean]> = {};
for (const v of ["v1", "v2 refactor", "v3 bug"] as const) {
  const total = makeCart(v);
  verdict[v] = [behaviorTest(total), implementationTest(total)];
  const show = (ok: boolean) => (ok ? "pass" : "FAIL");
  console.log(`   ${v.padEnd(15)} ${show(verdict[v][0]).padStart(16)}${" ".repeat(18)}${show(verdict[v][1]).padStart(10)}`);
}
console.log("   the implementation test failed on a safe refactor and passed on a real bug");
assert.deepEqual(verdict["v1"], [true, true]);
assert.deepEqual(verdict["v2 refactor"], [true, false]); // false alarm
assert.deepEqual(verdict["v3 bug"], [false, true]); // missed bug: the helpers ran in the same order, the total is wrong
