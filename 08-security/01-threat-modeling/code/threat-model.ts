/**
 * A threat model as data: list the parts, derive the questions, rank the answers. Then: why one layer is not enough.
 * Run: npx tsx 08-security/01-threat-modeling/code/threat-model.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

// 1. The system: parts, each in a zone of trust, and the flows between them
type Kind = "external" | "process" | "store";
const parts: Record<string, { kind: Kind; zone: string }> = {
  browser: { kind: "external", zone: "internet" },
  paymentProvider: { kind: "external", zone: "partner" },
  api: { kind: "process", zone: "app" },
  worker: { kind: "process", zone: "app" },
  database: { kind: "store", zone: "data" },
};
const flows: [from: string, to: string, what: string][] = [
  ["browser", "api", "orders, login"],
  ["paymentProvider", "api", "webhook: paid"],
  ["api", "worker", "jobs"],
  ["api", "database", "SQL"],
];

// 2. STRIDE: which questions make sense for which kind of part
const questions = {
  S: "Spoofing: can someone pretend to be another?",
  T: "Tampering: can someone change data?",
  R: "Repudiation: can someone deny what they did?",
  I: "Information disclosure: can someone read too much?",
  D: "Denial of service: can someone stop it?",
  E: "Elevation of privilege: can someone do more than allowed?",
};
const applies: Record<Kind | "flow", (keyof typeof questions)[]> = {
  external: ["S", "R"],
  process: ["S", "T", "R", "I", "D", "E"],
  store: ["T", "R", "I", "D"],
  flow: ["T", "I", "D"],
};
const all = Object.values(parts).reduce((n, p) => n + applies[p.kind].length, 0) + flows.length * applies.flow.length;
const crossing = flows.filter(([a, b]) => parts[a].zone !== parts[b].zone);
console.log(`${all} questions in all. Start with the ${crossing.length} flows that cross a trust boundary:`);
for (const [a, b, what] of crossing) console.log(`  ${a} (${parts[a].zone}) → ${b} (${parts[b].zone}): ${what}`);
assert.equal(all, 32);
assert.deepEqual(crossing.map(([a, b]) => `${a}>${b}`), ["browser>api", "paymentProvider>api", "api>database"]);

// 3. Answers, ranked. Likelihood and impact from 1 to 3 are estimates, but they give an order
interface Threat { id: string; type: keyof typeof questions; what: string; likelihood: number; impact: number; answer?: string }
const threats: Threat[] = [
  { id: "T1", type: "S", what: "Forged webhook marks an order as paid", likelihood: 3, impact: 3 },
  { id: "T2", type: "I", what: "A customer reads another customer's order by changing the ID", likelihood: 3, impact: 3, answer: "owner check in every query, with a test" },
  { id: "T3", type: "R", what: "An employee grants a refund, and nobody can say who", likelihood: 2, impact: 2 },
  { id: "T4", type: "D", what: "Search with a huge page size", likelihood: 2, impact: 1, answer: "limit of 100" },
];
const open = threats.filter((t) => !t.answer).sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact);
console.log("\nstill open, worst first:");
for (const t of open) console.log(`  ${t.id} risk ${t.likelihood * t.impact}  ${questions[t.type].split(":")[0]}: ${t.what}`);
assert.deepEqual(open.map((t) => t.id), ["T1", "T3"]);

// 4. Defence in depth: one attack against every combination of three layers
const full = new DatabaseSync(":memory:");
full.exec(`CREATE TABLE products (name TEXT, price INT); INSERT INTO products VALUES ('Lamp', 40);
           CREATE TABLE users (email TEXT, hash TEXT); INSERT INTO users VALUES ('ada@example.com', 'HASH-OF-ADA')`);
const productsOnly = new DatabaseSync(":memory:"); // stands for a database role that cannot see users
productsOnly.exec("CREATE TABLE products (name TEXT, price INT); INSERT INTO products VALUES ('Lamp', 40)");

interface Layers { validate: boolean; parameters: boolean; leastPrivilege: boolean }
function search(term: string, on: Layers): string {
  if (on.validate && !/^[\p{L}\p{N} -]{1,40}$/u.test(term)) return "400";
  const db = on.leastPrivilege ? productsOnly : full;
  try {
    const rows = on.parameters
      ? db.prepare("SELECT name, price FROM products WHERE name = ?").all(term)
      : db.prepare(`SELECT name, price FROM products WHERE name = '${term}'`).all(); // the bug
    return JSON.stringify(rows);
  } catch { return "500"; }
}
const attack = "x' UNION SELECT email, hash FROM users --";
console.log("\nvalidate  parameters  least privilege   result of the attack");
let leaks = 0;
for (let i = 0; i < 8; i++) {
  const on = { validate: !!(i & 4), parameters: !!(i & 2), leastPrivilege: !!(i & 1) };
  const result = search(attack, on);
  const leaked = result.includes("HASH-OF-ADA");
  if (leaked) leaks++;
  console.log(`${Object.values(on).map((v, k) => (v ? "on" : "-").padEnd([10, 12, 18][k])).join("")}${leaked ? "LEAKED " : "stopped"} ${result}`);
  assert.equal(search("Lamp", on), '[{"name":"Lamp","price":40}]'); // normal use works with every combination
}
assert.equal(leaks, 1); // only without any layer. Any single one may fail
