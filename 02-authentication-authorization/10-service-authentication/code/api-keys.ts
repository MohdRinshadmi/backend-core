/**
 * API keys (hashed, scoped, rotated) and HMAC-signed requests (tamper and replay resistant).
 * Run: npx tsx 02-authentication-authorization/10-service-authentication/code/api-keys.ts
 */
import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

// ── API keys ────────────────────────────────────────────────────────────
type KeyRow = { prefix: string; project: string; scopes: string[]; lastUsedAt: number | null };
const rows = new Map<string, KeyRow>(); // sha256(key) → details. The key itself is never stored.
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

function createKey(project: string, scopes: string[]): string {
  const key = `acme_live_${randomBytes(32).toString("base64url")}`; // a recognisable prefix helps secret scanners
  rows.set(sha(key), { prefix: key.slice(0, 14), project, scopes, lastUsedAt: null });
  return key; // shown to the customer once
}
function authorize(header: string | undefined, scope: string): { status: number; project?: string } {
  const key = /^Bearer (\S+)$/.exec(header ?? "")?.[1];
  const row = key && rows.get(sha(key));
  if (!row) return { status: 401 };
  row.lastUsedAt = Date.now();
  return row.scopes.includes(scope) ? { status: 200, project: row.project } : { status: 403 };
}

const key1 = createKey("shop", ["orders:read"]);
console.log("shown once:   ", key1);
console.log("in the database:", { hash: [...rows.keys()][0].slice(0, 16) + "…", ...[...rows.values()][0] });
assert.equal(authorize(`Bearer ${key1}`, "orders:read").status, 200);
assert.equal(authorize(`Bearer ${key1}`, "orders:write").status, 403);
assert.equal(authorize(`Bearer ${key1}x`, "orders:read").status, 401);
assert.equal(authorize(undefined, "orders:read").status, 401);
assert.ok(!JSON.stringify([...rows]).includes(key1));

// Rotation with no downtime: both work, then the old one goes once it is no longer used
const key2 = createKey("shop", ["orders:read"]);
assert.ok([key1, key2].every((k) => authorize(`Bearer ${k}`, "orders:read").project === "shop"));
rows.delete(sha(key1));
assert.deepEqual([key1, key2].map((k) => authorize(`Bearer ${k}`, "orders:read").status), [401, 200]);
console.log("rotation: the old key is dead, the new one works");

// ── Signed requests ─────────────────────────────────────────────────────
type Signed = { method: string; path: string; body: Buffer; ts: number; nonce: string; sig: string };
const secret = randomBytes(32); // known to client and server, never transmitted
const macOf = (r: Omit<Signed, "sig">) =>
  createHmac("sha256", secret).update([r.ts, r.nonce, r.method, r.path, createHash("sha256").update(r.body).digest("hex")].join("\n")).digest();

function signRequest(method: string, path: string, body: string, ts = Math.floor(Date.now() / 1000)): Signed {
  const r = { method, path, body: Buffer.from(body), ts, nonce: randomUUID() };
  return { ...r, sig: macOf(r).toString("base64") };
}
const seen = new Set<string>(); // in production: Redis, SET NX with an expiry
function verifyRequest(r: Signed): string {
  if (Math.abs(Date.now() / 1000 - r.ts) > 300) return "too old";
  const given = Buffer.from(r.sig, "base64"), expected = macOf(r);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return "bad signature";
  if (seen.has(r.nonce)) return "replayed"; // checked after the signature, so strangers cannot fill the store
  seen.add(r.nonce);
  return "ok";
}

const req = signRequest("POST", "/v1/payouts", '{"to":"ada","amount":100}');
const results = {
  genuine: verifyRequest(req),
  "sent again": verifyRequest(req),
  "amount changed": verifyRequest({ ...req, body: Buffer.from('{"to":"ada","amount":99999}') }),
  "path changed": verifyRequest({ ...req, path: "/v1/refunds" }),
  "an hour old": verifyRequest(signRequest("GET", "/v1/orders", "", Math.floor(Date.now() / 1000) - 3600)),
  "re-serialised body": verifyRequest({ ...signRequest("POST", "/x", '{ "a": 1 }'), body: Buffer.from(JSON.stringify(JSON.parse('{ "a": 1 }'))) }),
};
console.log(results);
assert.deepEqual(Object.values(results), ["ok", "replayed", "bad signature", "bad signature", "too old", "bad signature"]);
console.log("the last case is the classic bug: always verify the raw bytes, not parsed and rebuilt JSON");
