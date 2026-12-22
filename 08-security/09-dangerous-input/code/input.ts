/**
 * Four inputs that look harmless: a file name, a JSON object, a text for a regex and a small compressed file.
 * Run: npx tsx 08-security/09-dangerous-input/code/input.ts
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import assert from "node:assert/strict";

// 1. Path traversal: a name that climbs out of the folder
const root = fs.mkdtempSync(path.join(os.tmpdir(), "uploads-demo-"));
const uploads = path.join(root, "uploads");
for (const [dir, file, text] of [["uploads", "cat.txt", "meow"], ["uploads-private", "salary.txt", "SECRET"], [".", "config.txt", "PASSWORD"]]) {
  fs.mkdirSync(path.join(root, dir), { recursive: true });
  fs.writeFileSync(path.join(root, dir, file), text);
}
const read = (p: string) => { try { return fs.readFileSync(p, "utf8"); } catch { return "404"; } };
const unsafe = (name: string) => read(path.join(uploads, name));
const replaceDots = (name: string) => read(path.join(uploads, name.replaceAll("../", "")));
const prefixOnly = (name: string) => { const p = path.resolve(uploads, name); return p.startsWith(uploads) ? read(p) : "400"; };
function safe(name: string) {
  if (name.includes("\0")) return "400";
  const p = path.resolve(uploads, name);
  const rel = path.relative(uploads, p);
  if (rel === "" || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) return "400";
  return read(p);
}
const names = ["cat.txt", "../config.txt", "....//config.txt", "../uploads-private/salary.txt", path.join(root, "config.txt")];
console.log("name".padEnd(34) + "join".padEnd(11) + "remove ../".padEnd(12) + "startsWith".padEnd(12) + "safe");
for (const n of names) {
  console.log(n.replace(root, "<root>").padEnd(34) + [unsafe(n).padEnd(11), replaceDots(n).padEnd(12), prefixOnly(n).padEnd(12), safe(n)].join(""));
  assert.ok(n === "cat.txt" ? safe(n) === "meow" : !/SECRET|PASSWORD/.test(safe(n)), n);
}
assert.equal(unsafe("../config.txt"), "PASSWORD");
assert.equal(replaceDots("....//config.txt"), "PASSWORD"); // removing ../ creates a new ../
assert.equal(prefixOnly("../uploads-private/salary.txt"), "SECRET"); // "uploads-private" starts with "uploads"
fs.rmSync(root, { recursive: true });

// 2. Prototype pollution: one JSON object changes every object in the process
type Obj = Record<string, any>;
function merge(target: Obj, source: Obj): Obj {
  for (const k of Object.keys(source)) {
    if (source[k] && typeof source[k] === "object") merge((target[k] ??= {}), source[k]);
    else target[k] = source[k];
  }
  return target;
}
const attack = JSON.parse('{"theme":"dark","__proto__":{"isAdmin":true}}');
merge({}, attack);
const visitor: Obj = { name: "eve" };
console.log("\nafter one careless merge, a new visitor has isAdmin =", visitor.isAdmin);
assert.equal(visitor.isAdmin, true);
delete (Object.prototype as Obj).isAdmin;

function safeMerge(target: Obj, source: Obj): Obj {
  for (const k of Object.keys(source)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (source[k] && typeof source[k] === "object" && !Array.isArray(source[k])) target[k] = safeMerge(Object.hasOwn(target, k) ? target[k] : {}, source[k]);
    else target[k] = source[k];
  }
  return target;
}
assert.equal(safeMerge({}, attack).theme, "dark");
safeMerge({}, JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}'));
assert.equal(({} as Obj).isAdmin, undefined);
assert.equal(new Map([["theme", "dark"]]).get("__proto__"), undefined); // a Map has no such problem

// 3. ReDoS: a regex that tries every way to split the text
const time = (f: () => unknown) => { const t = performance.now(); f(); return performance.now() - t; };
const evil = /^(\w+\s?)*$/; // "words with spaces": + inside * can divide the same letters in many ways
const good = /^\w+(?:\s\w+)*\s?$/; // the same language (without the empty text), with only one way to match
for (let i = 0; i < 20; i++) evil.test("a".repeat(14) + "!"); // warm up, or the first measurement includes compiling
const steps = [18, 21, 24].map((n) => { const text = "a".repeat(n) + "!"; return { n, evil: time(() => evil.test(text)), good: time(() => good.test(text)) }; });
console.log("\n" + steps.map((s) => `${s.n} letters: ${s.evil.toFixed(0)} ms against ${s.good.toFixed(2)} ms`).join("\n"));
assert.ok(steps[2].evil > 4 * steps[0].evil); // in theory 64 times as long for 6 more letters
assert.ok(time(() => good.test("a".repeat(50_000) + "!")) < 200);
for (const t of ["hello", "hello world", "hello world ", "two  spaces", "!"]) assert.equal(good.test(t), evil.test(t), t);

// 4. Decompression bomb: small on the way, huge in memory
const bomb = gzipSync(Buffer.alloc(50_000_000));
console.log(`\n${(bomb.length / 1000).toFixed(0)} kB become 50,000 kB when unpacked`);
assert.ok(bomb.length < 60_000);
assert.throws(() => gunzipSync(bomb, { maxOutputLength: 1_000_000 }), { code: "ERR_BUFFER_TOO_LARGE" });
assert.equal(gunzipSync(gzipSync("fine"), { maxOutputLength: 1_000_000 }).toString(), "fine");
console.log("with maxOutputLength: refused");
