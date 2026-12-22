/**
 * Webhooks from both sides: signed delivery with retries, and a receiver that stays correct.
 * Run: npx tsx 03-api-development/10-webhooks/code/webhooks.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { AddressInfo } from "node:net";

const secret = randomBytes(32);
const mac = (id: string, ts: string, raw: Buffer, key: Buffer = secret) =>
  createHmac("sha256", key).update(`${id}.${ts}.`).update(raw).digest();

// ── Receiver ────────────────────────────────────────────────────────────
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE events (id TEXT PRIMARY KEY, body TEXT NOT NULL, processed INT NOT NULL DEFAULT 0);
         CREATE TABLE subscriptions (id TEXT PRIMARY KEY, status TEXT, version INT);`);

function verify(h: http.IncomingHttpHeaders, raw: Buffer): boolean {
  const id = String(h["webhook-id"]), ts = String(h["webhook-timestamp"]);
  if (!(Math.abs(Date.now() / 1000 - Number(ts)) <= 300)) return false; // also refuses NaN
  const expected = mac(id, ts, raw);
  return String(h["webhook-signature"]).split(" ").some((part) => { // several signatures allow rotation
    const given = Buffer.from(part.replace(/^v1,/, ""), "base64");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

let requests = 0;
let outages = 2; // the first two valid deliveries hit a failing server
const server = http.createServer(async (req, res) => {
  requests++;
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks); // the raw bytes, before any parsing
  if (!verify(req.headers, raw)) return void res.writeHead(401).end();
  if (outages-- > 0) return void res.writeHead(503).end();
  db.prepare("INSERT INTO events (id, body) VALUES (?, ?) ON CONFLICT DO NOTHING").run(String(req.headers["webhook-id"]), raw.toString());
  res.writeHead(200).end(); // stored, so it is safe to answer. Duplicates get 200 as well.
});

/** Runs separately from the request, as a background job would. */
function worker(): number {
  const rows = db.prepare("SELECT id, body FROM events WHERE processed = 0").all() as { id: string; body: string }[];
  for (const row of rows) {
    const e = JSON.parse(row.body) as { subscription: string; status: string; version: number };
    db.exec("BEGIN"); // effect and "processed" mark commit together
    db.prepare(`INSERT INTO subscriptions VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE
                SET status = excluded.status, version = excluded.version WHERE excluded.version > subscriptions.version`)
      .run(e.subscription, e.status, e.version); // an older event changes nothing
    db.prepare("UPDATE events SET processed = 1 WHERE id = ?").run(row.id);
    db.exec("COMMIT");
  }
  return rows.length;
}

// ── Sender ──────────────────────────────────────────────────────────────
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
async function post(id: string, body: string, o: { ts?: number; key?: Buffer } = {}): Promise<number> {
  const ts = String(o.ts ?? Math.floor(Date.now() / 1000));
  const res = await fetch(url, {
    method: "POST", body, redirect: "manual", signal: AbortSignal.timeout(5000),
    headers: { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": `v1,${mac(id, ts, Buffer.from(body), o.key).toString("base64")}` },
  });
  await res.arrayBuffer();
  return res.status;
}
async function deliver(id: string, event: unknown, attempts = 5) {
  for (let i = 0; i < attempts; i++) {
    const status = await post(id, JSON.stringify(event)).catch(() => 0);
    console.log(`deliver ${id}, attempt ${i + 1}: ${status}`);
    if (status >= 200 && status < 300) return;
    await new Promise((r) => setTimeout(r, Math.random() * 20 * 2 ** i)); // in production: seconds growing to hours
  }
  throw new Error("give up, and tell the customer");
}

const cancelled = { subscription: "sub_1", status: "cancelled", version: 2 };
const activated = { subscription: "sub_1", status: "active", version: 1 };
await deliver("evt_2", cancelled); // the newer event arrives first
await deliver("evt_1", activated);
assert.equal(await post("evt_1", JSON.stringify(activated)), 200); // a duplicate

assert.equal(await post("evt_9", JSON.stringify({ ...activated, version: 99 }), { key: randomBytes(32) }), 401); // forged
assert.equal(await post("evt_2", JSON.stringify(cancelled), { ts: Math.floor(Date.now() / 1000) - 3600 }), 401); // old

assert.equal(worker(), 2);
assert.equal(worker(), 0);
const sub = db.prepare("SELECT status, version FROM subscriptions WHERE id = 'sub_1'").get() as { status: string; version: number };
console.log(`${requests} requests received, 2 events processed, subscription is ${sub.status}`);
assert.deepEqual({ ...sub }, { status: "cancelled", version: 2 }); // not resurrected by the late "active"
server.close();
server.closeAllConnections();
