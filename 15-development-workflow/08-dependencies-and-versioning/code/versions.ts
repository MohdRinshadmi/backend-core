/**
 * Dependency versions from first principles: a semver range matcher (^, ~, x, >=, pre-releases), what the same
 * package.json installs on different days without a lockfile, how a resolver dedupes or nests shared dependencies,
 * and "libyears" as a measure of how far behind you are. Package names and dates are made up.
 * Run: npx tsx 15-development-workflow/08-dependencies-and-versioning/code/versions.ts
 */
import assert from "node:assert/strict";

// ── 1. Semantic versions and ranges ──
type V = { major: number; minor: number; patch: number; pre: string[] };
const parse = (s: string): V => {
  const m = s.match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/);
  if (!m) throw new Error(`not a version: ${s}`);
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split(".") : [] };
};
function compare(a: V, b: V): number {
  for (const k of ["major", "minor", "patch"] as const) if (a[k] !== b[k]) return a[k] - b[k];
  if (!a.pre.length || !b.pre.length) return b.pre.length - a.pre.length; // 1.0.0 > 1.0.0-rc.1
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i], y = b.pre[i];
    if (x === undefined) return -1; if (y === undefined) return 1;
    const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
    if (nx && ny && +x !== +y) return +x - +y;
    if (nx !== ny) return nx ? -1 : 1;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}
/** Turns one range term into [lower inclusive, upper exclusive) bounds, like npm's semver. */
function bounds(term: string): [V, V | null, V] {
  const t = term.trim();
  if (t === "*" || t === "x") return [parse("0.0.0"), null, parse("0.0.0")];
  const xr = t.match(/^(\d+)(?:\.(\d+|x))?(?:\.(x))?$/);
  if (xr) { const maj = +xr[1]; return xr[2] === undefined || xr[2] === "x" ? [parse(`${maj}.0.0`), parse(`${maj + 1}.0.0-0`), parse(`${maj}.0.0`)] : [parse(`${maj}.${xr[2]}.0`), parse(`${maj}.${+xr[2] + 1}.0-0`), parse(`${maj}.${xr[2]}.0`)]; }
  const op = t.match(/^(\^|~|>=|<|=)?(.+)$/)!;
  const v = parse(op[2]);
  const at = (s: string) => parse(s);
  switch (op[1]) {
    case "^": return [v, v.major > 0 ? at(`${v.major + 1}.0.0-0`) : v.minor > 0 ? at(`0.${v.minor + 1}.0-0`) : at(`0.0.${v.patch + 1}-0`), v];
    case "~": return [v, at(`${v.major}.${v.minor + 1}.0-0`), v];
    case ">=": return [v, null, v];
    default: return [v, at(`${v.major}.${v.minor}.${v.patch + 1}-0`), v]; // exact
  }
}
function satisfies(version: string, range: string) {
  const v = parse(version);
  return range.split("||").some((alt) => {
    const [lo, hi, anchor] = bounds(alt);
    if (compare(v, lo) < 0 || (hi && compare(v, hi) >= 0)) return false;
    // A pre-release only matches a range that names a pre-release of the same major.minor.patch.
    if (v.pre.length) return anchor.pre.length > 0 && anchor.major === v.major && anchor.minor === v.minor && anchor.patch === v.patch;
    return true;
  });
}
const table: [string, string, boolean][] = [
  ["1.4.9", "^1.2.3", true], ["2.0.0", "^1.2.3", false], ["1.2.2", "^1.2.3", false],
  ["1.2.9", "~1.2.3", true], ["1.3.0", "~1.2.3", false],
  ["0.3.9", "^0.3.1", true], ["0.4.0", "^0.3.1", false], ["0.0.4", "^0.0.3", false],
  ["1.9.0", "1.x", true], ["2.1.0", ">=1.5.0", true],
  ["2.0.0-beta.2", "^1.2.3", false], ["2.0.0-rc.1", "^2.0.0-beta.1", true], ["2.0.1-rc.1", "^2.0.0-beta.1", false],
  ["1.0.0", "1.0.0", true], ["3.1.0", "^1.0.0 || ^3.0.0", true],
];
console.log("1. Does the version satisfy the range?");
for (const [v, r, want] of table) {
  const got = satisfies(v, r);
  console.log(`   ${v.padEnd(14)} ${r.padEnd(20)} ${got ? "yes" : "no"}`);
  assert.equal(got, want, `${v} ${r}`);
}
assert.ok(compare(parse("1.0.0-alpha"), parse("1.0.0-alpha.1")) < 0 && compare(parse("1.0.0-rc.1"), parse("1.0.0")) < 0);

// ── 2. The same package.json on different days ──
const registry: Record<string, [string, string][]> = { // version, publish date
  "fastparse": [["4.17.20", "2026-01-10"], ["4.17.21", "2026-03-02"], ["4.18.0", "2026-06-15"], ["5.0.0", "2026-08-01"]],
  "tinyqueue": [["0.3.1", "2025-11-20"], ["0.3.2", "2026-04-11"], ["0.4.0", "2026-05-30"]],
};
const manifest = { fastparse: "^4.17.20", tinyqueue: "^0.3.1" };
const resolve = (name: string, range: string, onDate: string) => registry[name].filter(([v, d]) => d <= onDate && satisfies(v, range)).map(([v]) => v).sort((a, b) => compare(parse(b), parse(a)))[0];
const installs = ["2026-02-01", "2026-07-01", "2026-09-01"].map((date) => ({ date, deps: Object.fromEntries(Object.entries(manifest).map(([n, r]) => [n, resolve(n, r, date)])) }));
console.log(`\n2. package.json says ${JSON.stringify(manifest)}. Installed without a lockfile on three days:`);
for (const i of installs) console.log(`   ${i.date}: ${Object.entries(i.deps).map(([n, v]) => `${n}@${v}`).join(", ")}`);
const lock = installs[0].deps;
console.log(`   with the lockfile written on ${installs[0].date}, every install (npm ci) gets: ${Object.entries(lock).map(([n, v]) => `${n}@${v}`).join(", ")}`);
console.log("   (fastparse 4.18.0 arrived inside ^4.17.20: a 'minor' release CI picked up and the developer laptop did not)");
assert.equal(installs[0].deps.fastparse, "4.17.20"); assert.equal(installs[1].deps.fastparse, "4.18.0"); assert.equal(installs[2].deps.fastparse, "4.18.0");
assert.equal(installs[2].deps.tinyqueue, "0.3.2"); // ^0.3.1 never takes 0.4.0

// ── 3. Shared dependencies: dedupe or nest ──
// Your app depends on three packages that all use "colorlib", with different ranges.
const colorlib = ["2.1.0", "2.4.1", "2.9.0", "3.0.0", "3.2.0"];
function install(requirers: Record<string, string>) {
  const ranges = Object.values(requirers);
  const shared = colorlib.filter((v) => ranges.every((r) => satisfies(v, r))).sort((a, b) => compare(parse(b), parse(a)))[0];
  if (shared) return { copies: 1, layout: [`node_modules/colorlib@${shared}  (used by ${Object.keys(requirers).join(", ")})`] };
  // npm puts the most-wanted version at the top and nests the others inside the packages that need them
  const best = (r: string) => colorlib.filter((v) => satisfies(v, r)).sort((a, b) => compare(parse(b), parse(a)))[0];
  const byVersion = new Map<string, string[]>();
  for (const [pkg, r] of Object.entries(requirers)) { const v = best(r); byVersion.set(v, [...(byVersion.get(v) ?? []), pkg]); }
  const [top, ...rest] = [...byVersion].sort((a, b) => b[1].length - a[1].length);
  return { copies: byVersion.size, layout: [`node_modules/colorlib@${top[0]}  (used by ${top[1].join(", ")})`, ...rest.flatMap(([v, pkgs]) => pkgs.map((p) => `node_modules/${p}/node_modules/colorlib@${v}`))] };
}
const compatible = install({ "logger": "^2.1.0", "cli-table": "^2.4.0", "chartkit": "^2.0.0" });
const split = install({ "logger": "^2.1.0", "cli-table": "^3.0.0", "chartkit": "^2.0.0" });
console.log("\n3. Three dependencies share colorlib:");
console.log("   ranges ^2.1.0, ^2.4.0, ^2.0.0 -> one copy:"); for (const l of compatible.layout) console.log(`      ${l}`);
console.log("   ranges ^2.1.0, ^3.0.0, ^2.0.0 -> two copies (two majors cannot be shared):"); for (const l of split.layout) console.log(`      ${l}`);
assert.equal(compatible.copies, 1); assert.equal(split.copies, 2);

// ── 4. How far behind? libyears ──
const today = "2026-12-01";
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
const deps: [string, string, string, string, string][] = [ // name, used, used date, latest, latest date
  ["fastparse", "4.17.21", "2026-03-02", "5.0.0", "2026-08-01"],
  ["web-framework", "4.18.2", "2024-10-08", "5.1.0", "2026-03-31"],
  ["orm-kit", "0.29.1", "2023-01-15", "0.36.0", "2026-10-20"],
  ["tinyqueue", "0.4.0", "2026-05-30", "0.4.0", "2026-05-30"],
];
console.log(`\n4. libyears on ${today}: for each dependency, the time between the release you use and the latest release`);
let total = 0;
for (const [n, used, ud, latest, ld] of deps) {
  const ly = days(ud, ld) / 365.25; total += ly;
  console.log(`   ${n.padEnd(14)} ${used.padEnd(8)} -> ${latest.padEnd(7)} ${ly.toFixed(1).padStart(4)} years behind${parse(latest).major !== parse(used).major || (parse(used).major === 0 && parse(latest).minor !== parse(used).minor) ? "  (breaking upgrade waiting)" : ""}`);
}
console.log(`   total: ${total.toFixed(1)} libyears. Upgrading a little every week keeps each step small; this list means three migrations at once.`);
assert.ok(total > 5 && total < 7);
