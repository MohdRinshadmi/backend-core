/**
 * End-to-end tests of a real API with an asynchronous worker: fixed sleeps against polling, a shared test account
 * against unique data, and automatic retries that hide a real bug.
 * Run: npx tsx 13-testing/07-end-to-end-tests/code/e2e.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";

// Deterministic "randomness" per test, from its own data: results do not depend on request order
const roll = (key: string) => createHash("sha1").update(key).digest().readUInt32BE(0) / 2 ** 32;

// ── The system: an API, and a worker that confirms orders and sends emails later ──
const users = new Map<string, string>(), orders = new Map<string, { user: string; status: string }>(), emails: string[] = [];
let nextId = 1;
const worker = (orderId: string, email: string) => {
  const r = roll(email);
  const latency = r < 0.9 ? 30 + roll(email + "l") * 120 : 200 + roll(email + "l") * 300; // usually 30-150 ms, sometimes 200-500 ms
  setTimeout(() => {
    orders.get(orderId)!.status = "confirmed";
    emails.push(email);
    if (roll(email + "dup") < 0.03) emails.push(email); // THE BUG: 3% of confirmations email the customer twice
  }, latency);
};
const server = http.createServer(async (req, res) => {
  let raw = ""; for await (const c of req) raw += c;
  const body = raw ? JSON.parse(raw) : {};
  const json = (status: number, data: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(data));
  const url = new URL(req.url!, "http://x");
  if (req.method === "POST" && url.pathname === "/signup") { if (!users.has(body.email)) users.set(body.email, `u${nextId++}`); return json(201, { id: users.get(body.email) }); }
  if (req.method === "POST" && url.pathname === "/orders") { const id = `o${nextId++}`; orders.set(id, { user: body.userId, status: "pending" }); worker(id, body.email); return json(202, { id, status: "pending" }); }
  let m = /^\/orders\/(\w+)$/.exec(url.pathname);
  if (m) return json(200, orders.get(m[1]));
  m = /^\/users\/(\w+)\/orders$/.exec(url.pathname);
  if (m) return json(200, [...orders.values()].filter((o) => o.user === m![1]));
  if (url.pathname === "/emails") return json(200, emails.filter((e) => e === url.searchParams.get("to")));
  json(404, {});
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const api = async (path: string, body?: object) => (await fetch(base + path, body ? { method: "POST", body: JSON.stringify(body) } : {})).json();
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ── The end-to-end test: sign up, order, wait for confirmation, check what the customer sees ──
type Wait = (orderId: string) => Promise<void>;
const fixedSleep = (ms: number): Wait => () => sleep(ms);
const poll: Wait = async (orderId) => { const deadline = Date.now() + 3000; while ((await api(`/orders/${orderId}`)).status !== "confirmed" && Date.now() < deadline) await sleep(25); };
async function journey(email: string, wait: Wait): Promise<{ ok: boolean; why: string; ms: number }> {
  const t = performance.now();
  const { id: userId } = await api("/signup", { email });
  const { id: orderId } = await api("/orders", { userId, email, item: "lamp" });
  await wait(orderId);
  const ms = performance.now() - t;
  if ((await api(`/orders/${orderId}`)).status !== "confirmed") return { ok: false, why: "not confirmed yet", ms };
  if ((await api(`/users/${userId}/orders`)).length !== 1) return { ok: false, why: "user has other orders", ms };
  if ((await api(`/emails?to=${encodeURIComponent(email)}`)).length !== 1) return { ok: false, why: "email sent twice", ms };
  return { ok: true, why: "", ms };
}
const runAll = async (n: number, emailFor: (i: number) => string, wait: Wait) => { // 20 at a time, like 20 parallel CI workers
  const out: Awaited<ReturnType<typeof journey>>[] = [];
  for (let i = 0; i < n; i += 20) out.push(...(await Promise.all(Array.from({ length: Math.min(20, n - i) }, (_, k) => journey(emailFor(i + k), wait)))));
  return out;
};
const summary = (rs: Awaited<ReturnType<typeof journey>>[]) => {
  const why: Record<string, number> = {};
  for (const r of rs) if (!r.ok) why[r.why] = (why[r.why] ?? 0) + 1;
  return { failed: rs.filter((r) => !r.ok).length, why, avg: rs.reduce((s, r) => s + r.ms, 0) / rs.length };
};

// 1. How to wait for asynchronous work
console.log("1. 100 journeys, 20 in parallel, each with its own customer; how the test waits for the worker");
console.log("   wait                        failed   reasons                                  avg test time");
const waits: [string, Wait][] = [["sleep 100 ms", fixedSleep(100)], ["sleep 600 ms", fixedSleep(600)], ["poll every 25 ms, max 3 s", poll]];
const res: Record<string, ReturnType<typeof summary>> = {};
for (const [name, wait] of waits) {
  res[name] = summary(await runAll(100, (i) => `${name.replace(/\W/g, "")}-${i}@e2e.test`, wait));
  console.log(`   ${name.padEnd(27)} ${String(res[name].failed).padStart(6)}   ${JSON.stringify(res[name].why).padEnd(46)} ${res[name].avg.toFixed(0).padStart(6)} ms`);
}
assert.ok(res["sleep 100 ms"].why["not confirmed yet"] > 10); // how many depends on how busy the machine is: that is the flakiness
assert.ok(!res["sleep 600 ms"].why["not confirmed yet"] && !res["poll every 25 ms, max 3 s"].why["not confirmed yet"]);
assert.ok(res["poll every 25 ms, max 3 s"].avg < res["sleep 600 ms"].avg / 2);

// 2. A shared test account
const shared = summary(await runAll(100, () => "e2e-shared@e2e.test", poll));
console.log(`\n2. The same 100 journeys, all using one shared test account: ${shared.failed} failed ${JSON.stringify(shared.why)}`);
assert.ok(shared.why["user has other orders"] === 100);

// 3. Retries make the suite green and hide the real bug
const firstTry = await runAll(200, (i) => `retry-${i}@e2e.test`, poll);
const realBug = firstTry.filter((r) => r.why === "email sent twice").length;
let stillFailing = 0;
for (const [i, r] of firstTry.entries()) {
  if (r.ok) continue;
  let passed = false;
  for (let attempt = 1; attempt <= 2 && !passed; attempt++) passed = (await journey(`retry-${i}@e2e.test#${attempt}`, poll)).ok; // a retry is a new run with new data
  if (!passed) stillFailing++;
}
console.log(`\n3. 200 journeys; the system emails twice in 3% of orders`);
console.log(`   without retries: ${realBug} red tests, each pointing at the bug`);
console.log(`   with 2 automatic retries: ${stillFailing} red tests. The suite is green and the bug ships`);
assert.ok(realBug >= 3 && stillFailing === 0);
server.close();
