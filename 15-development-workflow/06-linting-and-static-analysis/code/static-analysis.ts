/**
 * Static analysis with the real TypeScript compiler: eight real bug patterns compiled with loose and strict settings,
 * a type-aware lint rule (floating promises) written against the compiler's AST and type checker, and a baseline that
 * lets a team adopt a new rule in an old codebase without fixing everything first.
 * Run: npx tsx 15-development-workflow/06-linting-and-static-analysis/code/static-analysis.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import ts from "typescript";

/** Type-checks in-memory files with the given options and returns the diagnostics per file. */
function check(files: Record<string, string>, options: ts.CompilerOptions) {
  const opts: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, lib: ["lib.es2022.d.ts"], noEmit: true, ...options };
  const host = ts.createCompilerHost(opts);
  const original = host.getSourceFile.bind(host);
  host.getSourceFile = (name, lang, ...rest) => (name in files ? ts.createSourceFile(name, files[name], lang, true) : original(name, lang, ...rest));
  host.fileExists = (name) => name in files || ts.sys.fileExists(name);
  host.readFile = (name) => files[name] ?? ts.sys.readFile(name);
  const program = ts.createProgram(Object.keys(files), opts, host);
  return { program, diagnostics: ts.getPreEmitDiagnostics(program).filter((d) => d.file && d.file.fileName in files) };
}

// ── 1. The same bugs, loose and strict ──
const bugs: Record<string, string> = {
  "undefined-access.ts": `
    type User = { name: string; manager?: { name: string } };
    export const managerName = (u: User) => u.manager.name.toUpperCase();           // crashes for users without a manager`,
  "find-may-miss.ts": `
    export const price = (items: { sku: string; price: number }[], sku: string) => items.find((i) => i.sku === sku).price;`,
  "implicit-any.ts": `
    export function total(lines) { return lines.reduce((s, l) => s + l.qty * l.price, 0); }
    total("not an array");                                                          // nothing stops this`,
  "index-access.ts": `
    const rates: Record<string, number> = { GB: 0.2, DE: 0.19 };
    export const vat = (country: string, net: number) => net * rates[country].toFixed(2).length; // rates["FR"] is undefined`,
  "array-index.ts": `
    export const first = (xs: string[]) => xs[0].trim();                           // empty array`,
  "catch-unknown.ts": `
    export function parse(s: string) { try { return JSON.parse(s); } catch (e) { return e.message.slice(0, 10); } } // e may not be an Error`,
  "this-in-callback.ts": `
    export class Counter { n = 0; start() { setTimeout(function () { this.n++; }, 10); } }  // 'this' is not the Counter`,
  "missing-case.ts": `
    type Status = "paid" | "refunded" | "disputed";
    export function label(s: Status): string { switch (s) { case "paid": return "Paid"; case "refunded": return "Refunded"; } } // "disputed" falls through`,
};
const configs: [string, ts.CompilerOptions][] = [
  ["loose (strict: false)", { strict: false }],
  ["strict: true", { strict: true }],
  ["strict + noUncheckedIndexedAccess", { strict: true, noUncheckedIndexedAccess: true }],
];
console.log(`1. ${Object.keys(bugs).length} files with a real bug each, checked by the TypeScript compiler:`);
const caught: Record<string, number> = {};
for (const [name, opts] of configs) {
  const { diagnostics } = check(bugs, opts);
  const files = new Set(diagnostics.map((d) => d.file!.fileName));
  caught[name] = files.size;
  console.log(`   ${name.padEnd(36)} ${files.size} of ${Object.keys(bugs).length} caught   missed: ${Object.keys(bugs).filter((f) => !files.has(f)).join(", ") || "none"}`);
}
assert.ok(caught["loose (strict: false)"] <= 1);
assert.ok(caught["strict: true"] >= 5);
assert.equal(caught["strict + noUncheckedIndexedAccess"], 8);

// ── 2. A type-aware lint rule: no floating promises ──
const app = `
  async function sendEmail(to: string): Promise<void> {}
  async function chargeCard(amount: number): Promise<boolean> { return true; }
  function log(msg: string): void {}
  export async function checkout(email: string, amount: number) {
    chargeCard(amount);                    // BUG: not awaited, a failure is never seen and checkout says "done"
    await sendEmail(email);
    log("done");
    const ok = await chargeCard(amount);
    void sendEmail("audit@example.com");   // explicitly fire-and-forget: allowed
    [1, 2].forEach(async (n) => { await sendEmail(String(n)); });
    sendEmail(email).catch(() => log("email failed"));  // handled
    return ok;
  }`;
function noFloatingPromises(program: ts.Program, fileName: string) {
  const checker = program.getTypeChecker();
  const sf = program.getSourceFile(fileName)!;
  const findings: { line: number; text: string }[] = [];
  const isPromise = (t: ts.Type) => t.getSymbol()?.getName() === "Promise";
  const visit = (node: ts.Node) => {
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
      const call = node.expression;
      const handled = ts.isPropertyAccessExpression(call.expression) && ["catch", "then", "finally"].includes(call.expression.name.text);
      if (!handled && isPromise(checker.getTypeAtLocation(call))) {
        findings.push({ line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: node.getText() });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return findings;
}
const { program } = check({ "app.ts": app }, { strict: true });
const floating = noFloatingPromises(program, "app.ts");
console.log("\n2. A custom rule using the type checker: a Promise-returning call whose result is dropped");
for (const f of floating) console.log(`   app.ts:${f.line}  ${f.text}`);
console.log("   not flagged: awaited calls, void-marked calls, calls with .catch(), and a non-promise log()");
assert.equal(floating.length, 1);
assert.ok(floating[0].text.startsWith("chargeCard(amount)"));

// ── 3. Adopting a rule in an old codebase: a baseline ──
// 120 existing files; the new rule finds 300 violations. Nobody will fix 300 at once, but nobody may add more.
type Finding = { file: string; rule: string; snippet: string };
const key = (f: Finding) => createHash("sha1").update(`${f.file}|${f.rule}|${f.snippet.trim()}`).digest("hex").slice(0, 12); // no line numbers: they shift
let seed = 31;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const existing: Finding[] = Array.from({ length: 300 }, (_, i) => ({ file: `src/f${Math.floor(random() * 120)}.ts`, rule: "no-floating-promises", snippet: `call${i}()` }));
const baseline = new Set(existing.map(key));
function ci(findings: Finding[]) {
  const fresh = findings.filter((f) => !baseline.has(key(f)));
  const fixed = [...baseline].filter((k) => !findings.some((f) => key(f) === k));
  return { pass: fresh.length === 0, fresh: fresh.length, fixed: fixed.length };
}
const unchanged = ci(existing);
const prAddsOne = ci([...existing, { file: "src/new.ts", rule: "no-floating-promises", snippet: "notify()" }]);
const prFixesTen = ci(existing.slice(10));
const lineShift = ci(existing.map((f) => ({ ...f, snippet: "  " + f.snippet }))); // code moved or reindented
console.log("\n3. A new rule finds 300 violations in old code. With a baseline in CI:");
console.log(`   nothing changed:              ${unchanged.pass ? "pass" : "FAIL"}`);
console.log(`   a PR adds one new violation:  ${prAddsOne.pass ? "pass" : "FAIL"} (${prAddsOne.fresh} new)`);
console.log(`   a PR fixes ten old ones:      ${prFixesTen.pass ? "pass" : "FAIL"}, baseline can shrink by ${prFixesTen.fixed}: the count only goes down`);
console.log(`   code reindented or moved:     ${lineShift.pass ? "pass" : "FAIL"} (keys use file, rule and trimmed code, not line numbers)`);
assert.ok(unchanged.pass && !prAddsOne.pass && prFixesTen.pass && prFixesTen.fixed === 10 && lineShift.pass);
