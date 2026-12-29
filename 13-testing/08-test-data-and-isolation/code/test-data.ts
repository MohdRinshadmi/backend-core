/**
 * Test data that does not make tests depend on each other: a shared fixture against factories, what happens when
 * the model grows, real parallel workers on one database, and random data a test silently depends on.
 * Run: npx tsx 13-testing/08-test-data-and-isolation/code/test-data.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";

let seed = 21;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shuffle = <T>(xs: T[]) => xs.map((x) => [random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

// ── The code under test ──
type Customer = { id: number; name: string; tier: "basic" | "gold"; age: number; country: string; cart: { sku: string; price: number }[] };
const total = (c: Customer) => { const sum = c.cart.reduce((s, i) => s + i.price, 0); return c.tier === "gold" ? sum * 0.9 : sum; };
const canBuyWine = (c: Customer) => c.age >= 18;

// ── 1. One shared fixture, twelve tests, many orders ──
type T = [string, (c: () => Customer) => boolean];
const suite: T[] = [
  ["empty cart costs 0", (c) => total(c()) === 0],
  ["basic customer pays full price", (c) => { const x = c(); x.cart.push({ sku: "mug", price: 10 }); return total(x) === 10; }],
  ["gold customer gets 10% off", (c) => { const x = c(); x.tier = "gold"; x.cart.push({ sku: "lamp", price: 50 }); return total(x) === 45; }],
  ["adult can buy wine", (c) => canBuyWine(c())],
  ["minor cannot buy wine", (c) => { const x = c(); x.age = 16; return !canBuyWine(x); }],
  ["new customer is basic", (c) => c().tier === "basic"],
  ...Array.from({ length: 6 }, (_, i): T => [`read-only test ${i + 1}`, (c) => c().name === "Ann"]),
];
const sharedFixture: Customer = { id: 1, name: "Ann", tier: "basic", age: 30, country: "GB", cart: [] };
const runs = 200;
const failingTests = new Map<string, number>();
let redRuns = 0;
for (let r = 0; r < runs; r++) {
  const fixture = structuredClone(sharedFixture); // fresh for each suite run, but shared by the tests inside it
  let red = false;
  for (const [name, test] of shuffle(suite)) if (!test(() => fixture)) { red = true; failingTests.set(name, (failingTests.get(name) ?? 0) + 1); }
  if (red) redRuns++;
}
const factory = (over: Partial<Customer> = {}): Customer => ({ id: 1, name: "Ann", tier: "basic", age: 30, country: "GB", cart: [], ...over });
let factoryRed = 0;
for (let r = 0; r < runs; r++) if (shuffle(suite).some(([, test]) => !test(() => factory()))) factoryRed++;
console.log(`1. 12 tests run in ${runs} random orders`);
console.log(`   one shared fixture object:  ${redRuns} red runs. Failures depend on which tests ran before:`);
for (const [name, n] of [...failingTests].sort((a, b) => b[1] - a[1])) console.log(`      ${name.padEnd(32)} failed in ${n} runs`);
console.log(`   a factory call per test:    ${factoryRed} red runs`);
assert.ok(redRuns > runs / 2 && factoryRed === 0);

// ── 2. The model grows: a new required field ──
const validate = (c: Partial<Customer>) => ["id", "name", "tier", "age", "country", "cart"].every((k) => k in c);
type V1Customer = Omit<Customer, "country">;
const literals: V1Customer[] = Array.from({ length: 30 }, (_, i) => ({ id: i, name: `C${i}`, tier: "basic", age: 30, cart: [] })); // 30 tests, each with its own literal
const literalFailures = literals.filter((c) => !validate(c)).length;
const builtWithFactory = Array.from({ length: 30 }, (_, i) => factory({ id: i, name: `C${i}` }));
console.log("\n2. Customers now need a country. 30 tests build customers:");
console.log(`   with object literals: ${literalFailures} tests to edit   with a factory: 1 place to edit (the factory), ${builtWithFactory.filter((c) => !validate(c)).length} tests broken`);
assert.equal(literalFailures, 30);

// ── 3. Parallel test workers on one database ──
const dir = mkdtempSync(join(tmpdir(), "testdata-"));
async function parallel(scheme: string) {
  const file = join(dir, `${scheme.replace(/\W/g, "")}.db`);
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL)");
  db.close();
  const code = `
    const { workerData, parentPort } = require("node:worker_threads");
    const { DatabaseSync } = require("node:sqlite");
    const { randomUUID } = require("node:crypto");
    const db = new DatabaseSync(workerData.file);
    db.exec("PRAGMA busy_timeout = 5000");
    let failed = 0;
    for (let i = 0; i < 50; i++) {
      const email = workerData.scheme === "fixed" ? "test@shop.io" : workerData.scheme === "counter" ? "user" + i + "@shop.io"
        : workerData.scheme === "worker+counter" ? "w" + workerData.worker + "-" + i + "@shop.io" : randomUUID() + "@shop.io";
      try { db.prepare("INSERT INTO users (email) VALUES (?)").run(email); } catch { failed++; }
    }
    db.close();
    parentPort.postMessage(failed);`;
  const failed = await Promise.all([0, 1, 2, 3].map((worker) => new Promise<number>((resolve, reject) => {
    const w = new Worker(code, { eval: true, workerData: { file, scheme, worker } });
    let result = 0;
    w.once("message", (n: number) => (result = n)); w.once("error", reject); w.once("exit", () => resolve(result)); // wait until the thread has closed the file
  })));
  return failed.reduce((a, b) => a + b, 0);
}
console.log("\n3. 4 parallel workers, 50 tests each, all creating a user in one database");
const unique: Record<string, number> = {};
for (const scheme of ["fixed", "counter", "worker+counter", "uuid"]) {
  unique[scheme] = await parallel(scheme);
  const how = { fixed: "test@shop.io", counter: "user<i>@shop.io", "worker+counter": "w<worker>-<i>@shop.io", uuid: "<uuid>@shop.io" }[scheme];
  console.log(`   ${how!.padEnd(24)} ${String(unique[scheme]).padStart(3)} of 200 tests failed on a duplicate email`);
}
assert.equal(unique.fixed, 199); assert.equal(unique.counter, 150); assert.equal(unique["worker+counter"], 0); assert.equal(unique.uuid, 0);
rmSync(dir, { recursive: true, force: true, maxRetries: 5 });

// ── 4. Random data the test silently depends on ──
const randomFactory = (rnd: () => number, over: Partial<Customer> = {}) => factory({ name: ["Ann", "Bo", "O'Neil"][Math.floor(rnd() * 3)], age: 10 + Math.floor(rnd() * 70), ...over });
let unseededRed = 0;
const testRuns = 1000;
for (let r = 0; r < testRuns; r++) if (!canBuyWine(randomFactory(Math.random))) unseededRed++; // "adult can buy wine", age left to chance
let explicitRed = 0;
for (let r = 0; r < testRuns; r++) if (!canBuyWine(randomFactory(Math.random, { age: 30 }))) explicitRed++; // the field that matters, set by the test
console.log(`\n4. "Adult can buy wine" with a factory that picks a random age from 10 to 79, run ${testRuns} times`);
console.log(`   age left random:      red ${unseededRed} times (${((unseededRed / testRuns) * 100).toFixed(0)}%), a different failure each time`);
console.log(`   test sets age: 30:    red ${explicitRed} times`);
assert.ok(unseededRed > 50 && explicitRed === 0);
