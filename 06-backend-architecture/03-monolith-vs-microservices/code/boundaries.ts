/**
 * Checks the borders of a modular monolith, and compares a function call with a network call.
 * Run: npx tsx 06-backend-architecture/03-monolith-vs-microservices/code/boundaries.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import path from "node:path";
import type { AddressInfo } from "node:net";

// ── A small codebase. A real checker would read these from disk. ────────
const TABLES: Record<string, string> = { orders: "orders", order_items: "orders", customers: "customers", invoices: "billing" };
const tidy: Record<string, string> = {
  "customers/index.ts": `export { nameOf } from "./queries.ts";`,
  "customers/queries.ts": `db.query("SELECT name FROM customers WHERE id = $1");`,
  "orders/index.ts": `export { placeOrder } from "./place.ts";`,
  "orders/place.ts": `import { nameOf } from "../customers/index.ts"; db.query("INSERT INTO orders VALUES ($1)");`,
  "billing/index.ts": `import { placeOrder } from "../orders/index.ts"; db.query("SELECT * FROM invoices");`,
};
const messy: Record<string, string> = {
  ...tidy,
  "orders/place.ts": `import { nameOf } from "../customers/queries.ts";`, // past the public face
  "orders/report.ts": `db.query("SELECT * FROM orders o JOIN customers c ON c.id = o.customer_id");`, // into foreign tables
  "customers/queries.ts": `import { total } from "../billing/index.ts";`, // closes a circle
};

const moduleOf = (file: string) => file.split("/")[0];
function check(files: Record<string, string>): string[] {
  const problems: string[] = [];
  const uses = new Map<string, Set<string>>();
  for (const [file, source] of Object.entries(files)) {
    const me = moduleOf(file);
    for (const [, target] of source.matchAll(/from "(\.[^"]+)"/g)) {
      const resolved = path.posix.join(path.posix.dirname(file), target);
      const other = moduleOf(resolved);
      if (other === me) continue;
      uses.set(me, (uses.get(me) ?? new Set()).add(other));
      if (resolved !== `${other}/index.ts`) problems.push(`${file} imports the inside of "${other}" (${resolved})`);
    }
    for (const [, table] of source.matchAll(/\b(?:FROM|JOIN|INTO|UPDATE)\s+(\w+)/g))
      if (TABLES[table] && TABLES[table] !== me) problems.push(`${file} touches table "${table}", which belongs to "${TABLES[table]}"`);
  }
  // Depth-first search: meeting a module that is still on the current path means a cycle
  const done = new Set<string>();
  const visit = (m: string, trail: string[]) => {
    if (trail.includes(m)) return void problems.push(`cycle: ${[...trail.slice(trail.indexOf(m)), m].join(" → ")}`);
    if (done.has(m)) return;
    for (const next of uses.get(m) ?? []) visit(next, [...trail, m]);
    done.add(m);
  };
  for (const m of uses.keys()) visit(m, []);
  return problems;
}
assert.deepEqual(check(tidy), []);
const found = check(messy);
console.log("violations in the messy version:");
found.forEach((p) => console.log("  -", p));
assert.equal(found.length, 3);
assert.ok(found.some((p) => p.startsWith("cycle:")));

// ── What a border over the network costs ────────────────────────────────
const price = (qty: number) => ({ total: qty * 1999 });
const server = http.createServer((req, res) => res.end(JSON.stringify(price(Number(new URL(req.url!, "http://x").searchParams.get("qty"))))));
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as AddressInfo).port}/?qty=2`;

let sum = 0, t = performance.now();
for (let i = 0; i < 100_000; i++) sum += price(i % 5).total;
const callMicros = ((performance.now() - t) * 1000) / 100_000;
for (let i = 0; i < 50; i++) await (await fetch(url)).json(); // warm up
t = performance.now();
for (let i = 0; i < 300; i++) assert.equal(((await (await fetch(url)).json()) as { total: number }).total, 3998);
const httpMicros = ((performance.now() - t) * 1000) / 300;
console.log(`\nfunction call: ${callMicros.toFixed(3)} µs    HTTP call on the same machine: ${httpMicros.toFixed(0)} µs`);
assert.ok(sum > 0 && httpMicros > callMicros * 100);

// ── And what it does to availability ────────────────────────────────────
console.log("\nservices needed   success   failure per 30 days");
for (const n of [1, 5, 10, 30]) {
  const ok = 0.999 ** n;
  console.log(`${String(n).padStart(15)} ${(ok * 100).toFixed(2).padStart(8)}% ${((1 - ok) * 30 * 24).toFixed(1).padStart(12)} h`);
}
assert.ok(0.999 ** 5 < 0.996);
server.close();
server.closeAllConnections();
