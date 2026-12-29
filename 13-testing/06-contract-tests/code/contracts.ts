/**
 * Consumer-driven contract tests: two consumers record what they need from a users service, a mock built from
 * the contract tests each consumer, and every provider version is checked against both contracts over real HTTP.
 * Run: npx tsx 13-testing/06-contract-tests/code/contracts.ts
 */
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";

// ── Matchers: the contract fixes types and shapes, not exact values ──
type Matcher = { like: unknown } | { [k: string]: Matcher };
const like = (example: unknown): Matcher => ({ like: example });
const example = (m: Matcher): unknown => ("like" in m ? m.like : Object.fromEntries(Object.entries(m).map(([k, v]) => [k, example(v as Matcher)])));
const mismatches = (m: Matcher, actual: unknown, path = "body"): string[] => {
  if ("like" in m) return typeof actual === typeof m.like && actual !== null ? [] : [`${path}: expected ${typeof m.like}, got ${actual === undefined ? "nothing" : typeof actual}`];
  if (typeof actual !== "object" || actual === null) return [`${path}: expected an object`];
  return Object.entries(m).flatMap(([k, v]) => mismatches(v as Matcher, (actual as Record<string, unknown>)[k], `${path}.${k}`)); // extra fields are allowed
};
type Interaction = { description: string; state: string; request: { method: string; path: string }; response: { status: number; body: Matcher } };
type Contract = { consumer: string; provider: string; interactions: Interaction[] };

const listen = async (handler: http.RequestListener) => {
  const server = http.createServer(handler);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
};

// ── The consumers' real client code ──
const ordersClient = (base: string) => ({ async customerLabel(id: number) { const u = await (await fetch(`${base}/users/${id}`)).json(); return `${u.name} <${u.email}>`; } });
const marketingClient = (base: string) => ({ async smsTarget(id: number) { const u = await (await fetch(`${base}/users/${id}`)).json(); return u.phone as string; } });

// ── 1. Consumer side: each team tests its client against a mock that serves the contract, and the run records it ──
async function consumerTest(consumer: string, interactions: Interaction[], run: (base: string) => Promise<void>): Promise<Contract> {
  const used: Interaction[] = [];
  const mock = await listen((req, res) => {
    const hit = interactions.find((i) => i.request.method === req.method && i.request.path === req.url);
    if (!hit) return res.writeHead(500).end("no interaction for " + req.url); // the client asked for something the contract does not say
    used.push(hit);
    res.writeHead(hit.response.status, { "content-type": "application/json" }).end(JSON.stringify(example(hit.response.body)));
  });
  try { await run(mock.base); } finally { mock.server.close(); }
  return { consumer, provider: "users", interactions: [...new Set(used)] };
}
const userExists = "user 42 exists";
const ordersContract = await consumerTest("orders", [{ description: "get a customer", state: userExists, request: { method: "GET", path: "/users/42" }, response: { status: 200, body: { id: like(42), name: like("Ann Lee"), email: like("ann@shop.io") } } }],
  async (base) => assert.equal(await ordersClient(base).customerLabel(42), "Ann Lee <ann@shop.io>"));
const marketingContract = await consumerTest("marketing", [{ description: "get a contact", state: userExists, request: { method: "GET", path: "/users/42" }, response: { status: 200, body: { id: like(42), phone: like("+44 7700 900123") } } }],
  async (base) => assert.equal(await marketingClient(base).smsTarget(42), "+44 7700 900123"));
console.log("1. Consumer tests passed against the mock; contracts recorded:");
for (const c of [ordersContract, marketingContract]) console.log(`   ${c.consumer.padEnd(10)} needs GET /users/42 with ${Object.keys(c.interactions[0].response.body).join(", ")}`);

// ── 2. Provider side: replay every contract against every provider version ──
const versions: Record<string, (u: { id: number; first: string; last: string; email: string; phone: string }) => object> = {
  "v1": (u) => ({ id: u.id, name: `${u.first} ${u.last}`, email: u.email, phone: u.phone }),
  "v2 adds avatarUrl": (u) => ({ id: u.id, name: `${u.first} ${u.last}`, email: u.email, phone: u.phone, avatarUrl: `/a/${u.id}.png` }),
  "v3 drops phone": (u) => ({ id: u.id, name: `${u.first} ${u.last}`, email: u.email, avatarUrl: `/a/${u.id}.png` }),
  "v4 renames name": (u) => ({ id: u.id, fullName: `${u.first} ${u.last}`, email: u.email, phone: u.phone }),
  "v5 id as string": (u) => ({ id: String(u.id), name: `${u.first} ${u.last}`, email: u.email, phone: u.phone }),
};
async function verify(version: string, contract: Contract) {
  const db = new Map<number, { id: number; first: string; last: string; email: string; phone: string }>();
  const states: Record<string, () => void> = { [userExists]: () => db.set(42, { id: 42, first: "Kim", last: "Park", email: "kim@shop.io", phone: "+44 7700 900456" }) };
  const provider = await listen((req, res) => {
    const u = db.get(Number(/^\/users\/(\d+)$/.exec(req.url ?? "")?.[1]));
    if (!u) return res.writeHead(404).end("{}");
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(versions[version](u)));
  });
  const problems: string[] = [];
  for (const i of contract.interactions) {
    states[i.state](); // "provider states": set up the data the interaction assumes
    const res = await fetch(provider.base + i.request.path, { method: i.request.method });
    if (res.status !== i.response.status) problems.push(`status ${res.status}`);
    problems.push(...mismatches(i.response.body, await res.json()));
  }
  provider.server.close();
  return problems;
}
console.log("\n2. Provider verification: every version against every consumer contract");
console.log(`   ${"provider version".padEnd(19)} ${"orders".padEnd(44)} marketing`);
const canDeploy: Record<string, boolean> = {};
let t = performance.now();
for (const v of Object.keys(versions)) {
  const [o, m] = [await verify(v, ordersContract), await verify(v, marketingContract)];
  canDeploy[v] = !o.length && !m.length;
  const cell = (p: string[]) => (p.length ? `FAIL ${p.join("; ")}` : "ok");
  console.log(`   ${v.padEnd(19)} ${cell(o).padEnd(44)} ${cell(m)}`);
}
const verifyMs = performance.now() - t;
console.log(`   can deploy: ${Object.entries(canDeploy).filter(([, ok]) => ok).map(([v]) => v).join(", ")}   (10 verifications in ${verifyMs.toFixed(0)} ms)`);
assert.deepEqual(canDeploy, { "v1": true, "v2 adds avatarUrl": true, "v3 drops phone": false, "v4 renames name": false, "v5 id as string": false });

// ── 3. The consumer's side of compatibility: strict and tolerant readers ──
const v2Body = versions["v2 adds avatarUrl"]({ id: 42, first: "Kim", last: "Park", email: "kim@shop.io", phone: "+44" });
const strictReader = (b: object) => Object.keys(b).every((k) => ["id", "name", "email", "phone"].includes(k)); // rejects unknown fields
const tolerantReader = (b: Record<string, unknown>) => typeof b.name === "string" && typeof b.email === "string"; // reads what it needs
console.log("\n3. Provider v2 adds a field");
console.log(`   strict reader (rejects unknown fields): ${strictReader(v2Body) ? "ok" : "BREAKS"}   tolerant reader: ${tolerantReader(v2Body as Record<string, unknown>) ? "ok" : "BREAKS"}`);
assert.equal(strictReader(v2Body), false); assert.equal(tolerantReader(v2Body as Record<string, unknown>), true);
