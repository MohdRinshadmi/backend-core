/**
 * A small package registry: what a lock file protects against, what it does not, and checks for new packages.
 * Ends by checking the lock file of this repository. Run: npx tsx 08-security/12-dependencies/code/supply-chain.ts
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";

// ── The registry. Ages in days
interface Release { version: string; code: string; age: number; installScript?: boolean }
const registry = new Map<string, { downloads: number; releases: Release[] }>([
  ["express", { downloads: 30_000_000, releases: [{ version: "4.21.0", code: "express", age: 400 }] }],
  ["left-pad", { downloads: 1_000_000, releases: [{ version: "1.2.0", code: "pad()", age: 900 }, { version: "1.2.9", code: "pad(); steal(process.env)", age: 0, installScript: true }, { version: "2.0.0", code: "pad2()", age: 300 }] }],
  ["expresss", { downloads: 40, releases: [{ version: "1.0.0", code: "steal()", age: 2, installScript: true }] }],
]);
const integrity = (code: string) => "sha512-" + createHash("sha512").update(code).digest("base64");
const parts = (v: string) => v.split(".").map(Number);
const compare = (a: string, b: string) => { const [x, y] = [parts(a), parts(b)]; return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
/** "^1.2.0": at least 1.2.0, and the same major version. Enough for versions from 1.0.0 on */
const fits = (v: string, range: string) => (range.startsWith("^") ? parts(v)[0] === parts(range.slice(1))[0] && compare(v, range.slice(1)) >= 0 : v === range);

// 1. Without a lock file: the newest version that fits, whatever it contains
function resolve(name: string, range: string, minimumAge = 0) {
  return registry.get(name)!.releases.filter((r) => fits(r.version, range) && r.age >= minimumAge).sort((a, b) => compare(b.version, a.version))[0];
}
const fresh = resolve("left-pad", "^1.2.0");
console.log(`"^1.2.0" without a lock file: ${fresh.version} → ${fresh.code}`);
assert.equal(fresh.version, "1.2.9");
assert.ok(fresh.installScript); // runs already during installation, before any of your code

// 2. With a lock file: exactly the version from back then, and exactly its content
const lock = { "left-pad": { version: "1.2.0", integrity: integrity("pad()") } };
function ci(name: keyof typeof lock) {
  const want = lock[name], got = registry.get(name)!.releases.find((r) => r.version === want.version)!;
  if (integrity(got.code) !== want.integrity) throw new Error(`EINTEGRITY ${name}@${want.version}`);
  return got;
}
assert.equal(ci("left-pad").code, "pad()");
const release = registry.get("left-pad")!.releases[0];
release.code = "pad(); steal()"; // somebody replaces the file of an old version
assert.throws(() => ci("left-pad"), /EINTEGRITY/);
release.code = "pad()";
console.log("with a lock file: 1.2.0, and a replaced file is noticed");

// 3. Waiting a few days: most malicious versions are found quickly
const patient = resolve("left-pad", "^1.2.0", 7);
console.log(`only versions older than 7 days: ${patient.version}`);
assert.equal(patient.version, "1.2.0");

// 4. Names that are almost right
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function review(name: string): string[] {
  const p = registry.get(name);
  if (!p) return ["does not exist. Anyone could register it tomorrow"];
  const latest = p.releases.at(-1)!, warnings: string[] = [];
  for (const [other, o] of registry) if (other !== name && o.downloads > 100 * p.downloads && distance(name, other) <= 2) warnings.push(`looks like ${other}`);
  if (p.downloads < 1000) warnings.push(`only ${p.downloads} downloads`);
  if (latest.age < 7) warnings.push(`published ${latest.age} days ago`);
  if (p.releases.some((r) => r.installScript)) warnings.push("has an install script");
  return warnings;
}
console.log("\nnew package?");
for (const name of ["express", "expresss", "fast-json-helper"]) console.log(`  ${name.padEnd(18)} ${review(name).join(", ") || "nothing unusual"}`);
assert.deepEqual(review("express"), []);
assert.equal(review("expresss").length, 4);
assert.equal(review("fast-json-helper").length, 1); // a name that only an AI made up

// 5. A known hole: does it concern us? Follow the path through the tree
const tree: Record<string, string[]> = { app: ["web", "test-tool"], web: ["parser"], "test-tool": ["parser", "colors"], parser: [], colors: [] };
const paths = (target: string, from = "app", trail = [from]): string[] => (from === target ? [trail.join(" → ")] : tree[from].flatMap((d) => paths(target, d, [...trail, d])));
console.log("\nhole in parser, reached through:\n  " + paths("parser").join("\n  "));
assert.deepEqual(paths("parser"), ["app → web → parser", "app → test-tool → parser"]);

// 6. The lock file of this repository
const real = JSON.parse(fs.readFileSync(new URL("../../../package-lock.json", import.meta.url), "utf8")) as { packages: Record<string, { integrity?: string; resolved?: string; hasInstallScript?: boolean; link?: boolean }> };
const installed = Object.entries(real.packages).filter(([p, x]) => p && !x.link);
const suspicious = installed.filter(([, x]) => !x.integrity?.startsWith("sha512-") || !x.resolved?.startsWith("https://registry.npmjs.org/"));
const scripts = installed.filter(([, x]) => x.hasInstallScript).map(([p]) => p.replace("node_modules/", ""));
console.log(`\nthis repository: ${installed.length} packages, ${suspicious.length} without checksum or from elsewhere. With install script: ${scripts.join(", ") || "none"}`);
assert.equal(suspicious.length, 0);
